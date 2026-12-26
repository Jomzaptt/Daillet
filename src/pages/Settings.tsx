import { useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Upload, Globe, Moon, Sun, Layers } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db, decrypt, encrypt } from '../lib/db';
import CategoryManager from '../components/CategoryManager';

function assertRecordType(type: unknown): 'expense' | 'income' {
  if (type === 'expense' || type === 'income') return type;
  throw new Error(`Invalid record/category type: ${type}`);
}

function validateBackup(data: unknown) {
  if (typeof data !== 'object' || data === null) {
    throw new Error('Backup is not an object');
  }
  const d = data as Record<string, unknown>;
  if (!Array.isArray(d.categories)) throw new Error('Missing or invalid categories array');
  if (!Array.isArray(d.records)) throw new Error('Missing or invalid records array');

  for (const c of d.categories) {
    if (!c || typeof c !== 'object') throw new Error('Invalid category entry');
    assertRecordType(c.type);
    if (typeof c.name !== 'string') throw new Error('Invalid category name');
    if (typeof c.isDefault !== 'boolean') throw new Error('Invalid category isDefault');
    if (typeof c.icon !== 'string') throw new Error('Invalid category icon');
  }

  for (const r of d.records) {
    if (!r || typeof r !== 'object') throw new Error('Invalid record entry');
    assertRecordType(r.type);
    if (typeof r.amount !== 'string') throw new Error('Invalid record amount');
    if (typeof r.categoryId !== 'number') throw new Error('Invalid record categoryId');
    if (typeof r.date !== 'string') throw new Error('Invalid record date');
    if (typeof r.timestamp !== 'number') throw new Error('Invalid record timestamp');
    if (r.note !== undefined && typeof r.note !== 'string') throw new Error('Invalid record note');
    if (r.eventId !== undefined && typeof r.eventId !== 'number') throw new Error('Invalid record eventId');
    if (r.order !== undefined && typeof r.order !== 'number') throw new Error('Invalid record order');
  }

  if (d.events !== undefined) {
    if (!Array.isArray(d.events)) throw new Error('Invalid events array');
    for (const ev of d.events) {
      if (!ev || typeof ev !== 'object') throw new Error('Invalid event entry');
      if (typeof ev.name !== 'string') throw new Error('Invalid event name');
      if (typeof ev.startDate !== 'string') throw new Error('Invalid event startDate');
      if (typeof ev.endDate !== 'string') throw new Error('Invalid event endDate');
    }
  }
}

function assignImportOrders(records: any[]): any[] {
  const groups = new Map<string, any[]>();
  for (const r of records) {
    const key = `${r.type}:${r.date}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  for (const group of groups.values()) {
    group.forEach((r, index) => {
      if (r.order === undefined) {
        r.order = (index + 1) * 1000;
      }
    });
  }
  return records;
}

export default function Settings({ theme, setTheme }: { theme: string, setTheme: (t: string) => void }) {
  const { t, i18n } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    const [rawCategories, rawRecords, rawEvents] = await Promise.all([
      db.categories.toArray(),
      db.records.toArray(),
      db.events.toArray(),
    ]);

    const categories = rawCategories.map(c => ({ ...c, name: decrypt(c.name) }));
    const records = rawRecords.map(r => ({
      ...r,
      amount: decrypt(r.amount),
      note: decrypt(r.note),
    }));
    const events = rawEvents.map(e => ({ ...e, name: decrypt(e.name) }));

    const data = { categories, records, events };
    const jsonStr = JSON.stringify(data, null, 2);

    if (Capacitor.isNativePlatform()) {
      const fileName = `daillet-backup-${new Date().toISOString().split('T')[0]}.json`;
      await Filesystem.writeFile({
        path: fileName,
        data: jsonStr,
        directory: Directory.Cache,
      });
      const fileUri = await Filesystem.getUri({
        path: fileName,
        directory: Directory.Cache,
      });
      await Share.share({
        title: 'Daillet',
        dialogTitle: t('export'),
        files: [fileUri.uri],
      });
    } else {
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `daillet-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        validateBackup(data);

        const recordsWithOrder = assignImportOrders([...data.records]);
        const encryptedCategories = data.categories.map((c: any) => {
          const { id: _id, ...rest } = c;
          return { ...rest, name: encrypt(c.name) };
        });
        const encryptedRecords = recordsWithOrder.map((r: any) => {
          const { id: _id, ...rest } = r;
          return {
            ...rest,
            amount: encrypt(r.amount),
            note: encrypt(r.note),
            order: r.order
          };
        });
        const encryptedEvents = data.events
          ? data.events.map((ev: any) => {
              const { id: _id, ...rest } = ev;
              return { ...rest, name: encrypt(ev.name) };
            })
          : [];

        await db.transaction('rw', db.categories, db.records, db.events, async () => {
          await db.categories.clear();
          await db.records.clear();
          await db.events.clear();

          await db.categories.bulkAdd(encryptedCategories);
          await db.records.bulkAdd(encryptedRecords);
          if (encryptedEvents.length > 0) await db.events.bulkAdd(encryptedEvents);
        });
        alert(t('backup_success'));
        window.location.reload();
      } catch (err) {
        console.error('Import failed:', err);
        alert(t('backup_invalid'));
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('settings')}</h1>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:shadow-md">
          <h3 className="mb-5 text-lg font-semibold flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10">
              <Globe size={16} className="text-primary" />
            </div>
            {t('appearance_language')}
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">{t('language')}</span>
              <select
                value={i18n.language}
                onChange={(e) => i18n.changeLanguage(e.target.value)}
                className="rounded-lg border bg-transparent px-3 py-1.5 text-sm transition-colors focus:border-primary focus:outline-none"
              >
                <option value="zh">简体中文</option>
                <option value="en">English</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm">{t('dark_mode')}</span>
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="rounded-lg p-2 transition-all duration-200 hover:bg-muted hover:scale-110"
              >
                {theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm transition-all duration-200 hover:shadow-md">
          <h3 className="mb-5 text-lg font-semibold flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/20">
              <Download size={16} className="text-accent-foreground" />
            </div>
            {t('data_management')}
          </h3>
          <div className="space-y-3">
            <button
              onClick={handleExport}
              className="flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all duration-200 hover:bg-muted hover:border-primary/30"
            >
              <Download size={16} /> {t('export')}
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-all duration-200 hover:bg-muted hover:border-primary/30"
            >
              <Upload size={16} /> {t('restore')}
            </button>
            <input
              type="file"
              accept=".json"
              ref={fileInputRef}
              onChange={handleImport}
              className="hidden"
            />
          </div>
        </div>

        <div className="rounded-xl border bg-card p-6 shadow-sm md:col-span-2">
          <h3 className="mb-5 text-lg font-semibold flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-chart-3/15">
              <Layers size={16} className="text-chart-3" />
            </div>
            {t('manage_categories')}
          </h3>
          <CategoryManager />
        </div>
      </div>
    </div>
  );
}
