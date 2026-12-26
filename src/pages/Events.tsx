import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, decrypt, type EventItem } from '../lib/db';
import { Calendar, Plus, Pencil, Trash2 } from 'lucide-react';
import EventModal from '../components/EventModal';
import ConfirmModal from '../components/ConfirmModal';
import { Link } from 'react-router-dom';

export default function Events() {
  const { t } = useTranslation();
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deleteEventId, setDeleteEventId] = useState<number | null>(null);

  const events = useLiveQuery(() => db.events.toArray(), []);

  const handleEdit = (e: React.MouseEvent, event: EventItem) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingEvent(event);
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    e.stopPropagation();
    setDeleteEventId(id);
  };

  const confirmDeleteEvent = async () => {
    if (deleteEventId !== null) {
      await db.transaction('rw', db.events, db.records, async () => {
        await db.events.delete(deleteEventId);
        await db.records.where('eventId').equals(deleteEventId).delete();
      });
      setDeleteEventId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">{t('events')}</h1>
        <button
          onClick={() => setShowAddEvent(true)}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md"
        >
          <Plus size={16} />
          {t('new_event')}
        </button>
      </div>

      {events?.length === 0 ? (
        <div className="rounded-xl border bg-card p-16 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
            <Calendar className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">{t('no_events')}</p>
          <p className="text-xs text-muted-foreground/60 mt-1">{t('add_first_event')}</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {events?.map((event) => (
            <Link
              key={event.id}
              to={`/events/${event.id}`}
              className="group block rounded-xl border bg-card shadow-sm transition-all duration-200 hover:shadow-md hover:border-primary/30 hover:-translate-y-0.5"
            >
              <div className="h-1.5 rounded-t-xl bg-gradient-to-r from-primary/60 to-accent/60" />
              <div className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-bold">{decrypt(event.name)}</h3>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {event.startDate} ~ {event.endDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => handleEdit(e, event)}
                      className="rounded-full p-2 text-muted-foreground transition-all hover:bg-primary/10 hover:text-primary md:opacity-0 md:group-hover:opacity-100"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={(e) => handleDelete(e, event.id!)}
                      className="rounded-full p-2 text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive md:opacity-0 md:group-hover:opacity-100"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showAddEvent && <EventModal onClose={() => setShowAddEvent(false)} />}
      {editingEvent && (
        <EventModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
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
