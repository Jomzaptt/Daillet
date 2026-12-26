import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Calendar, Plus, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { db, decrypt, type EventItem } from '../lib/db';
import { formatDateRange, formatMoney } from '../lib/format';
import EventModal from '../components/EventModal';
import ConfirmModal from '../components/ConfirmModal';

const EMPTY_STATS = { expense: 0, income: 0, count: 0 };

export default function Events() {
  const { t, i18n } = useTranslation();
  const [modalEvent, setModalEvent] = useState<EventItem | 'new' | null>(null);
  const [deleteEventId, setDeleteEventId] = useState<number | null>(null);

  const events = useLiveQuery(() => db.events.toArray(), []);
  const eventRecords = useLiveQuery(() => db.records.where('eventId').above(0).toArray(), []);

  const statsMap = useMemo(() => {
    const map = new Map<number, { expense: number; income: number; count: number }>();
    for (const r of eventRecords || []) {
      if (r.eventId === undefined) continue;
      let entry = map.get(r.eventId);
      if (!entry) {
        entry = { expense: 0, income: 0, count: 0 };
        map.set(r.eventId, entry);
      }
      const val = parseFloat(decrypt(r.amount) || '0');
      if (r.type === 'expense') entry.expense += val;
      else entry.income += val;
      entry.count += 1;
    }
    return map;
  }, [eventRecords]);

  const confirmDeleteEvent = async () => {
    if (deleteEventId === null) return;
    await db.transaction('rw', db.events, db.records, async () => {
      await db.events.delete(deleteEventId);
      await db.records.where('eventId').equals(deleteEventId).delete();
    });
    setDeleteEventId(null);
  };

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const todayDate = parseISO(todayStr);

  const getStatus = (event: EventItem) => {
    if (todayStr > event.endDate) return { label: t('event_ended'), cls: 'bg-muted text-muted-foreground' };
    if (todayStr < event.startDate) return { label: t('event_upcoming'), cls: 'bg-muted text-muted-foreground' };
    const days = differenceInCalendarDays(parseISO(event.endDate), todayDate);
    return {
      label: days > 0 ? t('event_days_left', { count: days }) : t('event_ongoing'),
      cls: 'bg-primary/10 text-primary',
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[20px] font-medium text-foreground">{t('events')}</h1>
        <button
          onClick={() => setModalEvent('new')}
          className="flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-[14px] font-medium text-primary-foreground transition-all duration-120 hover:bg-primary/90 active:scale-[0.98]"
        >
          <Plus size={16} strokeWidth={1.75} />
          {t('new_event')}
        </button>
      </div>

      {events && !events.length ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
          <Calendar className="mb-3 h-9 w-9 opacity-30" strokeWidth={1.25} />
          <p className="text-[14px]">{t('no_events')}</p>
          <p className="mt-1 text-[12px] opacity-70">{t('add_first_event')}</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {events?.map((event) => {
            const stats = (event.id !== undefined && statsMap.get(event.id)) || EMPTY_STATS;
            const status = getStatus(event);
            return (
              <div
                key={event.id}
                className="group relative rounded-xl border border-border bg-card p-5 transition-colors duration-120 hover:border-foreground/20"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/events/${event.id}`}
                        className="truncate text-[16px] font-medium text-foreground after:absolute after:inset-0 focus:outline-none"
                      >
                        {decrypt(event.name)}
                      </Link>
                      <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${status.cls}`}>
                        {status.label}
                      </span>
                    </div>
                    <p className="mt-1 text-[13px] text-muted-foreground">
                      {formatDateRange(event.startDate, event.endDate, i18n.language)}
                    </p>
                  </div>

                  <div className="relative z-10 flex items-center gap-0.5">
                    <button
                      onClick={() => setModalEvent(event)}
                      aria-label={t('edit')}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-muted hover:text-primary active:scale-[0.95] md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                    >
                      <Pencil size={15} strokeWidth={1.5} />
                    </button>
                    <button
                      onClick={() => setDeleteEventId(event.id!)}
                      aria-label={t('delete')}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-all duration-120 hover:bg-destructive/10 hover:text-destructive active:scale-[0.95] md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                    >
                      <Trash2 size={15} strokeWidth={1.5} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between border-t border-border pt-3">
                  <div className="flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-[18px] font-medium text-foreground">
                      <span className="mr-0.5 text-[0.7em] font-normal text-muted-foreground">¥</span>
                      {formatMoney(stats.expense)}
                    </span>
                    {stats.income > 0 && (
                      <span className="text-[13px] font-medium text-income">+¥{formatMoney(stats.income)}</span>
                    )}
                  </div>
                  <span className="text-[12px] text-muted-foreground">
                    {t('records_count', { count: stats.count })}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalEvent && (
        <EventModal
          event={modalEvent === 'new' ? undefined : modalEvent}
          onClose={() => setModalEvent(null)}
        />
      )}
      {deleteEventId !== null && (
        <ConfirmModal
          message={t('confirm_delete_event')}
          onConfirm={confirmDeleteEvent}
          onCancel={() => setDeleteEventId(null)}
        />
      )}
    </div>
  );
}
