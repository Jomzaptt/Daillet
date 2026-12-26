import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db, encrypt, decrypt, type EventItem } from '../lib/db';
import { useModalRegistry } from '../lib/modalContext.tsx';

export default function EventModal({ event, onClose }: { event?: EventItem, onClose: () => void }) {
  const { t } = useTranslation();
  const isEditMode = Boolean(event?.id);
  const [name, setName] = useState(event ? decrypt(event.name) : '');
  const [startDate, setStartDate] = useState(event?.startDate || '');
  const [endDate, setEndDate] = useState(event?.endDate || '');

  const { register, unregister } = useModalRegistry();
  useEffect(() => {
    register(onClose);
    return () => unregister(onClose);
  }, [onClose, register, unregister]);

  const handleSave = async () => {
    if (!name || !startDate || !endDate) return;
    if (startDate > endDate) return;

    try {
      const payload = {
        name: encrypt(name),
        startDate,
        endDate
      };
      if (isEditMode && event?.id) {
        await db.events.update(event.id, payload);
      } else {
        await db.events.add(payload);
      }
      onClose();
    } catch (err) {
      console.error('Failed to save event:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center animate-in fade-in duration-200">
      <div className="w-full max-w-md rounded-t-2xl bg-background p-6 shadow-xl sm:rounded-2xl animate-in slide-in-from-bottom-4 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">{isEditMode ? t('edit_event') : t('new_event')}</h2>
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-muted">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('event_name')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border bg-transparent px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder={t('event_name_placeholder')}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('start_date')}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-muted-foreground">{t('end_date')}</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-lg border bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              onClick={handleSave}
              disabled={!name || !startDate || !endDate}
              className="w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground shadow-sm transition-all duration-200 hover:bg-primary/90 hover:shadow-md disabled:opacity-50"
            >
              {t('save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
