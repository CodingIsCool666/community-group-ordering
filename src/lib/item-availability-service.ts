import { z } from 'zod';
import { getSupabaseServiceClient } from './supabaseClient';
import { syncOrderEventStatuses } from './events';
import { inventoryErrorFromDatabase } from './inventory-errors';

const availabilitySchema = z.array(z.object({
  item_id: z.string().uuid(),
  available_quantity: z.number().int().nonnegative().nullable(),
}));

export const fetchItemAvailabilityForEvent = async (
  eventId: string,
): Promise<Record<string, number | null>> => {
  z.string().uuid().parse(eventId);
  await syncOrderEventStatuses();
  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase.rpc('event_item_availability', {
    p_event_id: eventId,
  } as never);
  if (error) {
    const inventoryError = inventoryErrorFromDatabase(error);
    if (inventoryError) throw inventoryError;
    console.error('[inventory] availability lookup failed', error);
    throw new Error('Unable to check item availability. Please try again.');
  }

  const parsed = availabilitySchema.safeParse(data);
  if (!parsed.success) {
    throw new Error('Unable to check item availability. Please try again.');
  }
  return Object.fromEntries(parsed.data.map((row) => [row.item_id, row.available_quantity]));
};
