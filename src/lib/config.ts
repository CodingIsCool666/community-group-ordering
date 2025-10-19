export const TAX_RATE = 0.0825;
export const SERVICE_FEE = 0;
export const RESTAURANT_NAME =
  process.env.RESTAURANT_NAME ?? 'Example Kitchen';
export const RESTAURANT_TZ =
  process.env.RESTAURANT_TZ ?? 'America/Chicago';

const parseBooleanEnv = (value: string | undefined | null, fallback: boolean) => {
  if (value === undefined || value === null) return fallback;
  const normalized = value.trim().toLowerCase();
  if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
  if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  return fallback;
};

export const REQUIRE_OPEN_EVENT_FOR_CANCEL = parseBooleanEnv(
  process.env.ORDER_CANCEL_REQUIRE_OPEN_EVENT,
  true,
);
