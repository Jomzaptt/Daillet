import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { db, encrypt, decrypt, type EventItem } from '../lib/db';
import { useClosable } from '../lib/useClosable';
import { ModalShell } from './Primitives';

const INPUT_CLASS =
  'w-full rounded-xl border border-input bg-transparent px-3.5 py-2.5 text-[14px] transition-colors duration-120 focus:border-primary focus:outline-none';

export default function EventModal({ event, onClose }: { event?: EventItem; onClose: () => void }) {
  const { t } = useTranslation();
  const { closing, triggerClose } = useClosable(onClose, 180);
  const [name, setName] = useState(() => (event ? decrypt(event.name) : ''));
  const [startDate, setStartDate] = useState(event?.startDate || '');
  const [endDate, setEndDate] = useState(event?.endDate || '');

  const trimmedName = name.trim();
  const canSave = Boolean(trimmedName && startDate && endDate && startDate <= endDate);

  const handleSave = async () => {
    if (!canSave) return;
    try {
      const payload = { name: encrypt(trimmedName), startDate, endDate };
      if (event?.id) await db.events.update(event.id, payload);
      else await db.events.add(payload);
      triggerClose();
    } catch (err) {
      console.error('Failed to save event:', err);
    }
  };

  return (
    <ModalShell
      closing={closing}
      onClose={triggerClose}
      title={event?.id ? t('edit_event') : t('new_event')}
      closeLabel={t('close')}
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-[12px] text-muted-foreground">{t('event_name')}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT_CLASS}
            placeholder={t('event_name_placeholder')}
            autoFocus
          />
        </div>

        <div className="space-y-3 sm:grid sm:grid-cols-2 sm:gap-3 sm:space-y-0">
          <div>
            <label className="mb-1.5 block text-[12px] text-muted-foreground">{t('start_date')}</label>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] text-muted-foreground">{t('end_date')}</label>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={!canSave}
          className="w-full rounded-xl bg-primary py-3 text-[15px] font-medium text-primary-foreground transition-all duration-120 hover:bg-primary/90 active:scale-[0.98] disabled:opacity-40"
        >
          {t('save')}
        </button>
      </div>
    </ModalShell>
  );
}
