import { z } from 'zod';
import { MAX_EVENT_QUANTITY_LIMIT } from './event-quantity-limit';

const identifier = z.string().uuid().transform((value) => value.toLowerCase());
const entrySchema = z.discriminatedUnion('mode', [
  z.object({ item_id: identifier, mode: z.literal('default'), quantity_limit: z.null() }).strict(),
  z.object({ item_id: identifier, mode: z.literal('unlimited'), quantity_limit: z.null() }).strict(),
  z.object({
    item_id: identifier,
    mode: z.literal('custom'),
    quantity_limit: z.number().int().min(0).max(MAX_EVENT_QUANTITY_LIMIT),
  }).strict(),
]);
const entriesSchema = z.array(entrySchema).min(1).max(1000).refine(
  (entries) => new Set(entries.map((entry) => entry.item_id)).size === entries.length,
);

export type WindowItemLimitInput = z.infer<typeof entrySchema>;
export type WindowLimitItem = { id: string; name: string; defaultLimit: number | null };
export type WindowItemLimitOverride = { event_id: string; item_id: string; quantity_limit: number | null };

export const WINDOW_LIMIT_MIGRATION_MESSAGE =
  'Window item limits are not set up yet. Apply database migration 0012 before using these controls.';
export const INVALID_WINDOW_LIMIT_MESSAGE =
  'Choose a valid limit setting for every item. Custom limits must be whole numbers from 0 to 2147483647.';

export const parseWindowItemLimits = (input: unknown): WindowItemLimitInput[] | null => {
  if (typeof input !== 'string' || input.length > 100_000) return null;
  try {
    const parsed = entriesSchema.safeParse(JSON.parse(input));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

export const readWindowItemLimitPages = async (
  loadPage: (offset: number) => Promise<WindowItemLimitOverride[]>,
): Promise<WindowItemLimitOverride[]> => {
  let rows: WindowItemLimitOverride[] = [];
  while (true) {
    const page = await loadPage(rows.length);
    if (!page.length) return rows;
    rows = [...rows, ...page];
  }
};
