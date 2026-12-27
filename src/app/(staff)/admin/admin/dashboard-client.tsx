'use client';

import { useEffect, useMemo, useState } from 'react';
import { ExportCsvButton } from '@/components/admin/export-csv-button';
import { useTranslations } from '@/components/language-provider';
import { formatCurrency } from '@/lib/utils';

type DashboardEvent = {
  id: string;
  name: string;
};

type DashboardRow = {
  eventId: string;
  eventName: string;
  itemName: string;
  qty: number;
  totalCents: number;
};

type DashboardClientProps = {
  events: DashboardEvent[];
  rows: DashboardRow[];
};

const STORAGE_KEY = 'admin-dashboard-selected-events';

export const DashboardClient = ({ events, rows }: DashboardClientProps) => {
  const t = useTranslations();
  const [selectedIds, setSelectedIds] = useState<string[]>(() => events.map((event) => event.id));
  const [hydrated, setHydrated] = useState(false);

  const eventIdList = useMemo(() => events.map((event) => event.id), [events]);

  useEffect(() => {
    if (hydrated) return;
    if (events.length === 0) {
      setSelectedIds([]);
      setHydrated(true);
      return;
    }

    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const filtered = parsed.filter((id): id is string => typeof id === 'string' && eventIdList.includes(id));
          if (filtered.length > 0) {
            setSelectedIds(filtered);
            setHydrated(true);
            return;
          }
        }
      }
    } catch {
      // ignore parse/storage errors and fall back to defaults
    }

    setSelectedIds([...eventIdList]);
    setHydrated(true);
  }, [events.length, eventIdList, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    setSelectedIds((prev) => {
      const filtered = prev.filter((id) => eventIdList.includes(id));
      if (
        filtered.length === prev.length &&
        filtered.every((value, index) => value === prev[index])
      ) {
        return prev;
      }
      return filtered;
    });
  }, [eventIdList, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedIds));
    } catch {
      // ignore write errors
    }
  }, [hydrated, selectedIds]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleEvent = (eventId: string) => {
    setSelectedIds((prev) =>
      prev.includes(eventId) ? prev.filter((id) => id !== eventId) : [...prev, eventId],
    );
  };

  const selectAll = () => setSelectedIds([...eventIdList]);
  const clearSelection = () => setSelectedIds([]);

  const eventsById = useMemo(() => {
    const map = new Map<
      string,
      { name: string; rows: { itemName: string; qty: number; totalCents: number }[] }
    >();
    rows.forEach((row) => {
      const entry =
        map.get(row.eventId) ??
        {
          name: row.eventName,
          rows: [] as { itemName: string; qty: number; totalCents: number }[],
        };
      entry.rows.push({
        itemName: row.itemName,
        qty: row.qty,
        totalCents: row.totalCents,
      });
      map.set(row.eventId, entry);
    });
    return map;
  }, [rows]);

  const aggregatedRows = useMemo(() => {
    const aggregation = new Map<string, { qty: number; totalCents: number }>();
    rows.forEach((row) => {
      if (!selectedIdSet.has(row.eventId)) return;
      const entry = aggregation.get(row.itemName) ?? { qty: 0, totalCents: 0 };
      entry.qty += row.qty;
      entry.totalCents += row.totalCents;
      aggregation.set(row.itemName, entry);
    });
    return Array.from(aggregation.entries())
      .map(([itemName, value]) => ({ itemName, ...value }))
      .sort((a, b) => a.itemName.localeCompare(b.itemName));
  }, [rows, selectedIdSet]);

  const perEventCsv = useMemo<(string | number)[][]>(
    () => [
      [t('Event'), t('Item'), t('Qty'), t('Total ($)')],
      ...rows
        .filter((row) => selectedIdSet.has(row.eventId))
        .map((row) => [row.eventName, row.itemName, row.qty, (row.totalCents / 100).toFixed(2)]),
    ],
    [rows, selectedIdSet, t],
  );

  const aggregatedCsv = useMemo<(string | number)[][]>(() => {
    const totalQty = aggregatedRows.reduce((sum, item) => sum + item.qty, 0);
    const totalCents = aggregatedRows.reduce((sum, item) => sum + item.totalCents, 0);

    return [
      [t('Item'), t('Qty'), t('Total ($)')],
      ...aggregatedRows.map((item) => [
        item.itemName,
        item.qty,
        (item.totalCents / 100).toFixed(2),
      ]),
      [t('Total'), totalQty, (totalCents / 100).toFixed(2)],
    ];
  }, [aggregatedRows, t]);

  const aggregatedTotals = useMemo(() => {
    const qty = aggregatedRows.reduce((sum, item) => sum + item.qty, 0);
    const totalCents = aggregatedRows.reduce((sum, item) => sum + item.totalCents, 0);
    return { qty, totalCents };
  }, [aggregatedRows]);

  const selectedEvents = useMemo(
    () => events.filter((event) => selectedIdSet.has(event.id)),
    [events, selectedIdSet],
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">{t('Admin Dashboard')}</h1>
        <p className="text-sm text-slate-600">
          {t(
            'Review item totals per event and across selected events. Export CSV for quick reporting.',
          )}
        </p>
      </header>

      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="mb-1 text-xl font-semibold text-slate-900">
              {t('Select events to include')}
            </h2>
            <p className="text-sm text-slate-600">
              {t('Totals across events update as you select or deselect events.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="no-print btn btn-ghost px-4 py-2 text-sm"
            >
              {t('Select all')}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="no-print btn btn-ghost px-4 py-2 text-sm"
            >
              {t('Clear')}
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {events.map((event) => {
            const checked = selectedIdSet.has(event.id);
            return (
              <label
                key={event.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 select-none transition-colors hover:border-slate-400 has-checked:border-[var(--tint)] has-checked:bg-[var(--tint)] has-checked:text-[var(--primary)]"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-[var(--primary)]"
                  checked={checked}
                  onChange={() => toggleEvent(event.id)}
                />
                <span>{event.name}</span>
              </label>
            );
          })}
          {events.length === 0 && (
            <p className="text-sm text-slate-600">{t('No events available yet.')}</p>
          )}
        </div>
      </section>

      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="mb-1 text-xl font-semibold text-slate-900">
              {t('Per-event item totals')}
            </h2>
            <p className="text-sm text-slate-600">
              {t(
                'Each card lists item quantities and revenue for that event (cancelled orders excluded).',
              )}
            </p>
          </div>
          <ExportCsvButton
            filename="per_event_item_totals.csv"
            rows={perEventCsv}
            label={t('Export CSV')}
            className="btn btn-ghost rounded-full px-4 py-2 text-sm"
          />
        </div>

        {!selectedEvents.length ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-600">
            {t('Select at least one event to view per-event totals.')}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {selectedEvents.map((event) => {
              const payload = eventsById.get(event.id);

              if (!payload) {
                return (
                  <div
                    key={event.id}
                    className="flex min-w-0 flex-col rounded-2xl bg-slate-50 p-4 text-sm text-slate-600"
                  >
                    <span className="font-semibold text-slate-700">{event.name}</span>
                    <span className="mt-2">{t('No orders recorded.')}</span>
                  </div>
                );
              }

              const eventTotalCents = payload.rows.reduce(
                (sum, row) => sum + row.totalCents,
                0,
              );
              const eventTotalQty = payload.rows.reduce((sum, row) => sum + row.qty, 0);

              return (
                <div
                  key={event.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200"
                >
                  <div className="border-b border-slate-200 px-3 py-3">
                    <h3 className="text-base font-semibold text-slate-800">{payload.name}</h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {t('Qty')}: <span className="tabular-nums">{eventTotalQty}</span> &middot;{' '}
                      {t('Revenue')}:{' '}
                      <span className="tabular-nums">{formatCurrency(eventTotalCents)}</span>
                    </p>
                  </div>
                  <div className="flex-1 overflow-x-auto">
                    <table className="w-full min-w-[240px] text-sm [&_:is(td,th):not(:first-child)]:whitespace-nowrap">
                      <thead className="bg-slate-100 text-left text-sm font-medium text-slate-600">
                        <tr>
                          <th className="px-3 py-2">{t('Item')}</th>
                          <th className="px-3 py-2 text-right">{t('Qty')}</th>
                          <th className="px-3 py-2 text-right">{t('Total')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payload.rows.map((row) => (
                          <tr key={`${event.id}-${row.itemName}`} className="border-t border-slate-200">
                            <td className="px-3 py-2">{row.itemName}</td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                              {row.qty}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold tabular-nums">
                              {formatCurrency(row.totalCents)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-slate-300 bg-slate-100 text-sm font-semibold text-slate-800">
                          <td className="px-3 py-2 text-right">{t('Total')}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{eventTotalQty}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatCurrency(eventTotalCents)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="mb-1 text-xl font-semibold text-slate-900">
              {t('Totals across selected events')}
            </h2>
            <p className="text-sm text-slate-600">
              {t('Combined quantity and revenue for menu items across selected events.')}
            </p>
            <p className="text-sm text-slate-600">
              {t('Selected: {{selected}} / {{total}}', {
                selected: selectedIds.length,
                total: events.length,
              })}{' '}
              {selectedIds.length > 0 && (
                <span className="ml-2 text-slate-600">
                  {selectedEvents.map((event) => event.name).join(', ')}
                </span>
              )}
            </p>
          </div>
          <ExportCsvButton
            filename="selected_events_item_totals.csv"
            rows={aggregatedCsv}
            label={t('Export CSV')}
            className="btn btn-ghost rounded-full px-4 py-2 text-sm"
          />
        </div>

        {selectedIds.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-600">
            {t('Select at least one event to view combined totals.')}
          </p>
        ) : aggregatedRows.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 px-4 py-4 text-sm text-slate-600">
            {t('No orders found for the selected events.')}
          </p>
        ) : (
          <div className="overflow-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[240px] text-sm [&_:is(td,th):not(:first-child)]:whitespace-nowrap">
              <thead className="bg-slate-100 text-left text-sm font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-2">{t('Item')}</th>
                  <th className="px-4 py-2 text-right">{t('Qty')}</th>
                  <th className="px-4 py-2 text-right">{t('Total')}</th>
                </tr>
              </thead>
              <tbody>
                {aggregatedRows.map((row) => (
                  <tr key={row.itemName} className="border-t border-slate-200">
                    <td className="px-4 py-2">{row.itemName}</td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums">{row.qty}</td>
                    <td className="px-4 py-2 text-right font-semibold tabular-nums">
                      {formatCurrency(row.totalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-300 bg-slate-100 text-sm font-semibold text-slate-800">
                  <td className="px-4 py-2 text-right">{t('Combined total')}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{aggregatedTotals.qty}</td>
                  <td className="px-4 py-2 text-right tabular-nums">
                    {formatCurrency(aggregatedTotals.totalCents)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
