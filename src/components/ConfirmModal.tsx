import { useTranslation } from 'react-i18next';
import { useClosable } from '../lib/useClosable';
import { ModalShell } from './Primitives';

export default function ConfirmModal({
  message,
  onConfirm,
  onCancel,
}: {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { closing, triggerClose } = useClosable(onCancel, 160);

  return (
    <ModalShell closing={closing} onClose={triggerClose} variant="dialog">
      <p className="mb-6 text-[15px] leading-relaxed text-foreground">{message}</p>
      <div className="flex justify-end gap-2">
        <button
          onClick={triggerClose}
          className="rounded-xl px-4 py-2 text-[14px] font-medium text-muted-foreground transition-all duration-120 hover:bg-muted active:scale-[0.98]"
        >
          {t('cancel')}
        </button>
        <button
          onClick={onConfirm}
          className="rounded-xl bg-destructive px-4 py-2 text-[14px] font-medium text-destructive-foreground transition-all duration-120 hover:bg-destructive/90 active:scale-[0.98]"
        >
          {t('delete')}
        </button>
      </div>
    </ModalShell>
  );
}
