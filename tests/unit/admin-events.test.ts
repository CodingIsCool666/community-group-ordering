import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getDashboardDefaultEventIds,
  restoreDashboardEventIds,
  shiftEventTemplateByDays,
  sortAdminEvents,
  type AdminEventLike,
} from '@/lib/admin-events';

const now = new Date('2026-08-12T12:00:00.000Z');

const event = (
  overrides: Partial<AdminEventLike> & Pick<AdminEventLike, 'id' | 'status' | 'start_at'>,
): AdminEventLike => {
  const start = new Date(overrides.start_at);
  return {
    name: overrides.id,
    end_at: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    pickup_start: new Date(start.getTime() + 2 * 60 * 60 * 1000).toISOString(),
    pickup_end: new Date(start.getTime() + 3 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
};

test('sortAdminEvents puts current and upcoming events first by time, then historical events', () => {
  const sorted = sortAdminEvents(
    [
      event({ id: 'closed-yesterday', status: 'CLOSED', start_at: '2026-08-11T17:00:00.000Z' }),
      event({ id: 'upcoming-later', status: 'UPCOMING', start_at: '2026-08-14T17:00:00.000Z' }),
      event({ id: 'open-later', status: 'OPEN', start_at: '2026-08-13T17:00:00.000Z' }),
      event({ id: 'closed-old', status: 'CLOSED', start_at: '2026-08-01T17:00:00.000Z' }),
      event({ id: 'open-now', status: 'OPEN', start_at: '2026-08-12T11:00:00.000Z' }),
      event({ id: 'upcoming-soon', status: 'UPCOMING', start_at: '2026-08-12T17:00:00.000Z' }),
    ],
    now,
  );

  assert.deepEqual(
    sorted.map((entry) => entry.id),
    [
      'open-now',
      'upcoming-soon',
      'open-later',
      'upcoming-later',
      'closed-yesterday',
      'closed-old',
    ],
  );
});

test('restoreDashboardEventIds distinguishes an intentional clear from stale ids', () => {
  const liveEventIds = ['open', 'upcoming'];
  const defaults = ['open', 'upcoming'];

  assert.deepEqual(restoreDashboardEventIds([], liveEventIds, defaults), []);
  assert.deepEqual(
    restoreDashboardEventIds(['deleted-event'], liveEventIds, defaults),
    defaults,
  );
  assert.deepEqual(
    restoreDashboardEventIds(['upcoming', 'deleted-event'], liveEventIds, defaults),
    ['upcoming'],
  );
});

test('getDashboardDefaultEventIds selects all open events without mixing future events', () => {
  const defaults = getDashboardDefaultEventIds(
    [
      event({ id: 'closed-yesterday', status: 'CLOSED', start_at: '2026-08-11T17:00:00.000Z' }),
      event({ id: 'upcoming', status: 'UPCOMING', start_at: '2026-08-13T17:00:00.000Z' }),
      event({ id: 'open', status: 'OPEN', start_at: '2026-08-12T11:00:00.000Z' }),
      event({ id: 'open-second', status: 'OPEN', start_at: '2026-08-12T11:30:00.000Z' }),
      event({ id: 'closed-old', status: 'CLOSED', start_at: '2026-08-01T17:00:00.000Z' }),
    ],
    now,
  );

  assert.deepEqual(defaults, ['open', 'open-second']);
});

test('getDashboardDefaultEventIds falls back to one nearest useful event', () => {
  const upcoming = event({
    id: 'upcoming',
    status: 'UPCOMING',
    start_at: '2026-08-13T17:00:00.000Z',
  });
  const closed = event({
    id: 'closed',
    status: 'CLOSED',
    start_at: '2026-08-11T17:00:00.000Z',
  });

  assert.deepEqual(getDashboardDefaultEventIds([closed, upcoming], now), ['upcoming']);
  assert.deepEqual(getDashboardDefaultEventIds([closed], now), ['closed']);
});

test('shiftEventTemplateByDays safely moves all event windows forward seven days', () => {
  const shifted = shiftEventTemplateByDays(
    event({
      id: 'template',
      status: 'CLOSED',
      start_at: '2026-08-07T16:30:00.000Z',
      end_at: '2026-08-07T18:00:00.000Z',
      pickup_start: '2026-08-07T19:00:00.000Z',
      pickup_end: '2026-08-07T20:00:00.000Z',
      name: 'Friday Lunch',
    }),
    7,
  );

  assert.equal(shifted.name, 'Friday Lunch');
  assert.equal(shifted.status, 'UPCOMING');
  assert.equal(shifted.start_at, '2026-08-14T16:30:00.000Z');
  assert.equal(shifted.end_at, '2026-08-14T18:00:00.000Z');
  assert.equal(shifted.pickup_start, '2026-08-14T19:00:00.000Z');
  assert.equal(shifted.pickup_end, '2026-08-14T20:00:00.000Z');
});

test('shiftEventTemplateByDays preserves local wall-clock time across daylight saving changes', () => {
  const shifted = shiftEventTemplateByDays(
    event({
      id: 'dst-template',
      status: 'CLOSED',
      start_at: '2026-03-07T22:30:00.000Z',
      end_at: '2026-03-07T23:30:00.000Z',
      pickup_start: '2026-03-08T00:00:00.000Z',
      pickup_end: '2026-03-08T01:00:00.000Z',
    }),
    7,
    'America/Chicago',
  );

  assert.equal(shifted.start_at, '2026-03-14T21:30:00.000Z');
  assert.equal(shifted.end_at, '2026-03-14T22:30:00.000Z');
  assert.equal(shifted.pickup_start, '2026-03-14T23:00:00.000Z');
  assert.equal(shifted.pickup_end, '2026-03-15T00:00:00.000Z');
});
