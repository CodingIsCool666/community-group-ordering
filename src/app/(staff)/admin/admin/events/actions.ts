'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { isSchemaCacheError } from '@/lib/supabase/utils';
import { assertAdminSession } from '@/lib/auth';
import { localInputToUtcIso } from '@/lib/time';
import { translateServer } from '@/lib/i18n/server';

const eventSchema = z.object({
  name: z.string().min(1),
  start_at: z.string(),
  end_at: z.string(),
  pickup_start: z.string(),
  pickup_end: z.string(),
  pickup_location: z.string().min(1),
  status: z.enum(['UPCOMING', 'OPEN', 'CLOSED']).default('UPCOMING'),
});

export type EventFormState = {
  error?: string;
  success?: boolean;
};

export type EventUpdateState = EventFormState;

const normalizeEventTimes = (event: z.infer<typeof eventSchema>) => {
  try {
    return {
      ...event,
      start_at: localInputToUtcIso(event.start_at),
      end_at: localInputToUtcIso(event.end_at),
      pickup_start: localInputToUtcIso(event.pickup_start),
      pickup_end: localInputToUtcIso(event.pickup_end),
      pickup_location: event.pickup_location.trim(),
    };
  } catch (error) {
    throw new Error(
      error instanceof Error ? error.message : 'Invalid date provided.',
    );
  }
};

const validateChronology = (event: {
  start_at: string;
  end_at: string;
  pickup_start: string;
  pickup_end: string;
}) => {
  const start = Date.parse(event.start_at);
  const end = Date.parse(event.end_at);
  const pickupStart = Date.parse(event.pickup_start);
  const pickupEnd = Date.parse(event.pickup_end);

  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    Number.isNaN(pickupStart) ||
    Number.isNaN(pickupEnd)
  ) {
    return 'Provide valid dates.';
  }
  if (start >= end) {
    return 'Order window must end after it begins.';
  }
  if (pickupStart >= pickupEnd) {
    return 'Pickup window must end after it begins.';
  }
  return null;
};

export const createEventAction = async (
  _prev: EventFormState,
  formData: FormData,
): Promise<EventFormState> => {
  await assertAdminSession();

  const payload = eventSchema.safeParse({
    name: formData.get('name'),
    start_at: formData.get('start_at'),
    end_at: formData.get('end_at'),
    pickup_start: formData.get('pickup_start'),
    pickup_end: formData.get('pickup_end'),
    pickup_location: formData.get('pickup_location'),
    status: formData.get('status') ?? 'UPCOMING',
  });

  if (!payload.success) {
    return { error: await translateServer('Provide all required fields.') };
  }

  const client = getSupabaseServiceClient();
  let eventRecord;
  try {
    eventRecord = normalizeEventTimes(payload.data);
  } catch {
    return { error: await translateServer('Provide valid date values.') };
  }

  const chronologyError = validateChronology(eventRecord);
  if (chronologyError) {
    return { error: await translateServer(chronologyError) };
  }

  const { error } = await client
    .from('order_events')
    .insert(eventRecord as never);

  if (error) {
    if (isSchemaCacheError(error)) {
      return {
        error: await translateServer(
          'Supabase tables are not initialized. Run the SQL migration to create the order_events table before adding events.',
        ),
      };
    }
    return { error: error.message };
  }

  revalidatePath('/admin/events');
  revalidatePath('/events');
  revalidatePath('/menu');
  revalidatePath('/');
  revalidatePath('/checkout');
  return { success: true };
};

const eventUpdateSchema = eventSchema.extend({
  id: z.string().uuid(),
});

export const updateEventAction = async (
  _prev: EventUpdateState,
  formData: FormData,
): Promise<EventUpdateState> => {
  await assertAdminSession();

  const payload = eventUpdateSchema.safeParse({
    id: formData.get('id'),
    name: formData.get('name'),
    start_at: formData.get('start_at'),
    end_at: formData.get('end_at'),
    pickup_start: formData.get('pickup_start'),
    pickup_end: formData.get('pickup_end'),
    pickup_location: formData.get('pickup_location'),
    status: formData.get('status') ?? 'UPCOMING',
  });

  if (!payload.success) {
    return { error: await translateServer('Provide all required fields.') };
  }

  const { id, ...rawData } = payload.data;
  let data;
  try {
    data = normalizeEventTimes(rawData);
  } catch {
    return { error: await translateServer('Provide valid date values.') };
  }

  const chronologyError = validateChronology(data);
  if (chronologyError) {
    return { error: await translateServer(chronologyError) };
  }

  const client = getSupabaseServiceClient();
  const { error } = await client
    .from('order_events')
    .update(data as never)
    .eq('id', id);

  if (error) {
    if (isSchemaCacheError(error)) {
      return {
        error: await translateServer(
          'Supabase tables are not initialized. Run the SQL migration to create the order_events table before editing events.',
        ),
      };
    }
    return { error: error.message };
  }

  revalidatePath('/admin/events');
  revalidatePath('/events');
  revalidatePath('/menu');
  revalidatePath('/kitchen');
  revalidatePath('/');
  revalidatePath('/checkout');

  return { success: true };
};

export const deleteEventAction = async (formData: FormData) => {
  await assertAdminSession();
  const eventId = String(formData.get('id') ?? '');

  if (!eventId) {
    return { error: await translateServer('Event id is required.') };
  }

  const client = getSupabaseServiceClient();
  const { error } = await client.from('order_events').delete().eq('id', eventId);

  if (error) {
    if (isSchemaCacheError(error)) {
      return {
        error: await translateServer(
          'Supabase tables are not initialized. Run the SQL migration to create the order_events table before deleting events.',
        ),
      };
    }
    return { error: error.message };
  }

  revalidatePath('/admin/events');
  revalidatePath('/events');
  revalidatePath('/menu');
  revalidatePath('/kitchen');
  revalidatePath('/');
  revalidatePath('/checkout');

  return { success: true };
};

export const deleteEventFormAction = async (formData: FormData) => {
  await deleteEventAction(formData);
};

export const setEventStatusAction = async (formData: FormData) => {
  await assertAdminSession();
  const eventId = String(formData.get('event_id') ?? '');
  const status = String(formData.get('status') ?? 'UPCOMING').toUpperCase();

  if (
    !['UPCOMING', 'OPEN', 'CLOSED'].includes(status) ||
    !eventId
  ) {
    throw new Error(await translateServer('Invalid status or event id.'));
  }

  const client = getSupabaseServiceClient();
  if (status === 'OPEN') {
    const { error: closeError } = await client
      .from('order_events')
      .update({ status: 'CLOSED' } as never)
      .neq('id', eventId);
    if (closeError) {
      if (isSchemaCacheError(closeError)) {
        throw new Error(
          await translateServer(
            'Supabase tables are not initialized. Run the SQL migration to create the order_events table.',
          ),
        );
      }
      throw closeError;
    }
  }

  const { error } = await client
    .from('order_events')
    .update({ status } as never)
    .eq('id', eventId);
  if (error) {
    if (isSchemaCacheError(error)) {
      throw new Error(
        await translateServer(
          'Supabase tables are not initialized. Run the SQL migration to create the order_events table.',
        ),
      );
    }
    throw error;
  }

  revalidatePath('/admin/events');
  revalidatePath('/kitchen');
  revalidatePath('/events');
  revalidatePath('/menu');
  revalidatePath('/');
  revalidatePath('/checkout');
};

