import { useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Upload } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { format } from 'date-fns';
import { exportBackupData, importBackupData } from '../lib/db';
import { useToast } from '../lib/toastContext';
import { SegmentedControl } from '../components/Primitives';
import CategoryManager from '../components/CategoryManager';

type ThemeMode = 'light' | 'dark' | 'system';

const LANG_OPTIONS = [
  { value: 'zh', label: '简体中文' },
  { value: 'en', label: 'English' },
] as const;

export default function Settings({
  theme,
  setTheme,
}: {
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
}) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      const jsonStr = JSON.stringify(await exportBackupData(), null, 2);
      const fileName = `daillet-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;

      if (Capacitor.isNativePlatform()) {
        await Filesystem.writeFile({
          path: fileName,
          data: jsonStr,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
        await Share.share({ title: 'Daillet', dialogTitle: t('export'), files: [uri] });
        return;
      }

      const url = URL.createObjectURL(new Blob([jsonStr], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.show(t('export_success'), 'success');
    } catch (err) {
      console.error('Export failed:', err);
      toast.show(t('export_failed'), 'error');
    }
  };

  const handleImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        await importBackupData(JSON.parse(event.target?.result as string));
        toast.show(t('backup_success'), 'success');
      } catch (err) {
        console.error('Import failed:', err);
        toast.show(t('backup_invalid'), 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-[20px] font-medium text-foreground">{t('settings')}</h1>

      <div className="space-y-4">
        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-4 text-[13px] font-medium text-muted-foreground">{t('appearance_language')}</h2>
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[14px] text-foreground">{t('theme')}</span>
              <SegmentedControl
                value={theme}
                onChange={setTheme}
                itemClassName="flex-1 px-3 py-1.5 text-[13px] sm:flex-none"
                options={[
                  { value: 'light', label: t('theme_light') },
                  { value: 'dark', label: t('theme_dark') },
                  { value: 'system', label: t('theme_system') },
                ]}
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[14px] text-foreground">{t('language')}</span>
              <SegmentedControl
                value={i18n.language}
                onChange={(lng) => i18n.changeLanguage(lng)}
                itemClassName="flex-1 px-3 py-1.5 text-[13px] sm:flex-none"
                options={LANG_OPTIONS}
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-4 text-[13px] font-medium text-muted-foreground">{t('data_management')}</h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleExport}
              className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-[14px] font-medium text-foreground transition-all duration-120 hover:bg-muted active:scale-[0.98]"
            >
              <Download size={16} strokeWidth={1.5} />
              {t('export')}
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-[14px] font-medium text-foreground transition-all duration-120 hover:bg-muted active:scale-[0.98]"
            >
              <Upload size={16} strokeWidth={1.5} />
              {t('restore')}
            </button>
            <input type="file" accept=".json" ref={fileInputRef} onChange={handleImport} className="hidden" />
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="mb-4 text-[13px] font-medium text-muted-foreground">{t('manage_categories')}</h2>
          <CategoryManager />
        </section>
      </div>
    </div>
  );
}
