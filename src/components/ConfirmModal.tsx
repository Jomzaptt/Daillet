import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { useModalRegistry } from '../lib/modalContext.tsx';

interface ConfirmModalProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({ message, onConfirm, onCancel }: ConfirmModalProps) {
  const { t } = useTranslation();
  const { register, unregister } = useModalRegistry();

  useEffect(() => {
    register(onCancel);
    return () => unregister(onCancel);
  }, [onCancel, register, unregister]);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-2xl bg-background p-6 shadow-xl animate-in zoom-in-95 duration-200">
        <p className="text-sm text-foreground mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
          >
            {t('cancel')}
          </button>
          <button
            onClick={onConfirm}
            className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground transition-colors hover:bg-destructive/90"
          >
            {t('delete')}
          </button>
        </div>
      </div>
    </div>
  );
}
