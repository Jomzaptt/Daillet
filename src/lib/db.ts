import Dexie, { Table } from 'dexie';
import CryptoJS from 'crypto-js';

const LEGACY_KEY = 'daillet-default-secret-key';
const AES_PREFIX = 'U2FsdGVkX1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CACHE_LIMIT = 8192;

const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
const storedKey = isBrowser ? window.localStorage.getItem('daillet_secret_key') : null;
const SECRET_KEY = isBrowser
  ? storedKey || CryptoJS.lib.WordArray.random(32).toString()
  : 'test-secret-key';
if (isBrowser && !storedKey) window.localStorage.setItem('daillet_secret_key', SECRET_KEY);

const decryptCache = new Map<string, string>();

function cacheSet(cipher: string, plain: string) {
  if (decryptCache.size >= CACHE_LIMIT) decryptCache.clear();
  decryptCache.set(cipher, plain);
}

export function encrypt(data: string): string {
  const cipher = CryptoJS.AES.encrypt(data, SECRET_KEY).toString();
  cacheSet(cipher, data);
  return cipher;
}

function tryDecryptWithKey(ciphertext: string, key: string): string {
  if (!ciphertext) return '';
  try {
    return CryptoJS.AES.decrypt(ciphertext, key).toString(CryptoJS.enc.Utf8);
  } catch {
    return '';
  }
}

export function decrypt(ciphertext: string): string {
  if (!ciphertext) return '';
  const cached = decryptCache.get(ciphertext);
  if (cached !== undefined) return cached;
  const plain = tryDecryptWithKey(ciphertext, SECRET_KEY);
  cacheSet(ciphertext, plain);
  return plain;
}

function normalizeImportedText(value: string): string {
  if (!value.startsWith(AES_PREFIX)) return value;
  return decrypt(value) || tryDecryptWithKey(value, LEGACY_KEY) || value;
}

export type EntryType = 'expense' | 'income';

export interface Category {
  id?: number;
  type: EntryType;
  name: string;
  isDefault: boolean;
  icon: string;
}

export interface RecordItem {
  id?: number;
  type: EntryType;
  amount: string;
  categoryId: number;
  note: string;
  date: string;
  timestamp: number;
  eventId?: number;
  order?: number;
}

export interface EventItem {
  id?: number;
  name: string;
  startDate: string;
  endDate: string;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  categories: Category[];
  records: RecordItem[];
  events: EventItem[];
}

export class DailletDB extends Dexie {
  categories!: Table<Category, number>;
  records!: Table<RecordItem, number>;
  events!: Table<EventItem, number>;

  constructor() {
    super('DailletDB');
    this.version(1).stores({
      categories: '++id, type',
      records: '++id, type, date, categoryId, eventId',
      events: '++id',
    });
    this.version(2).stores({
      categories: '++id, type',
      records: '++id, type, date, categoryId, eventId, [type+date]',
      events: '++id',
    });
    this.version(3)
      .stores({
        categories: '++id, type',
        records: '++id, type, date, categoryId, eventId, [type+date]',
        events: '++id',
      })
      .upgrade(async (tx) => {
        const records: RecordItem[] = await tx.table('records').toArray();
        const updates: Array<{ key: number; changes: { order: number } }> = [];
        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          if (r.order === undefined && r.id !== undefined) {
            updates.push({ key: r.id, changes: { order: r.timestamp } });
          }
        }
        if (updates.length) await tx.table('records').bulkUpdate(updates);
      });
  }
}

export const db = new DailletDB();

export const DEFAULT_EXPENSE_CATEGORIES = ['食', '住', '行', '饮', '玩', '买'];
export const DEFAULT_INCOME_CATEGORIES = ['工资', '红包', '兼职', '生活费', '股票基金'];

export async function initializeDb(): Promise<void> {
  if ((await db.categories.count()) > 0) return;
  const seed: Category[] = [
    ...DEFAULT_EXPENSE_CATEGORIES.map((name) => ({
      type: 'expense' as const,
      name: encrypt(name),
      isDefault: true,
      icon: 'Wallet',
    })),
    ...DEFAULT_INCOME_CATEGORIES.map((name) => ({
      type: 'income' as const,
      name: encrypt(name),
      isDefault: true,
      icon: 'Banknote',
    })),
  ];
  await db.categories.bulkAdd(seed);
}

export async function getNextOrder(type: EntryType, date: string): Promise<number> {
  const records = await db.records.where('[type+date]').equals([type, date]).toArray();
  let maxOrder = 0;
  for (let i = 0; i < records.length; i++) {
    const val = records[i].order ?? records[i].timestamp;
    if (val > maxOrder) maxOrder = val;
  }
  return maxOrder + 1;
}

export async function moveRecord(
  type: EntryType,
  date: string,
  id: number,
  direction: -1 | 1
): Promise<void> {
  const records = await db.records.where('[type+date]').equals([type, date]).sortBy('order');
  const index = records.findIndex((r) => r.id === id);
  const targetIndex = index + direction;
  if (index === -1 || targetIndex < 0 || targetIndex >= records.length) return;
  await db.records.bulkUpdate([
    { key: records[index].id!, changes: { order: records[targetIndex].order } },
    { key: records[targetIndex].id!, changes: { order: records[index].order } },
  ]);
}

export async function reorderRecords(
  type: EntryType,
  date: string,
  activeId: number,
  overId: number
): Promise<void> {
  if (activeId === overId) return;
  const records = await db.records.where('[type+date]').equals([type, date]).sortBy('order');
  const activeIndex = records.findIndex((r) => r.id === activeId);
  const overIndex = records.findIndex((r) => r.id === overId);
  if (activeIndex === -1 || overIndex === -1) return;

  const [moved] = records.splice(activeIndex, 1);
  records.splice(overIndex, 0, moved);

  const updates: Array<{ key: number; changes: { order: number } }> = [];
  for (let i = 0; i < records.length; i++) {
    const nextOrder = (i + 1) * 1000;
    if (records[i].order !== nextOrder) {
      updates.push({ key: records[i].id!, changes: { order: nextOrder } });
    }
  }
  if (updates.length) await db.records.bulkUpdate(updates);
}

function asEntryType(type: unknown): EntryType {
  if (type === 'expense' || type === 'income') return type;
  throw new Error(`Invalid entry type: ${String(type)}`);
}

const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

export async function exportBackupData(): Promise<BackupPayload> {
  const [rawCategories, rawRecords, rawEvents] = await Promise.all([
    db.categories.toArray(),
    db.records.toArray(),
    db.events.toArray(),
  ]);

  return {
    schemaVersion: 3,
    exportedAt: new Date().toISOString(),
    categories: rawCategories.map((c) => ({ ...c, name: decrypt(c.name) })),
    records: rawRecords.map((r) => ({ ...r, amount: decrypt(r.amount), note: decrypt(r.note) })),
    events: rawEvents.map((e) => ({ ...e, name: decrypt(e.name) })),
  };
}

export async function importBackupData(raw: unknown): Promise<void> {
  if (!raw || typeof raw !== 'object') throw new Error('Invalid backup');
  const d = raw as Record<string, unknown>;
  if (!Array.isArray(d.categories) || !Array.isArray(d.records)) throw new Error('Missing tables');
  if (d.events !== undefined && !Array.isArray(d.events)) throw new Error('Invalid events');

  const catItems: Category[] = new Array(d.categories.length);
  const catOldIds: Array<number | undefined> = new Array(d.categories.length);
  for (let i = 0; i < d.categories.length; i++) {
    const c = d.categories[i];
    if (
      !c ||
      typeof c !== 'object' ||
      typeof c.name !== 'string' ||
      typeof c.isDefault !== 'boolean' ||
      typeof c.icon !== 'string'
    ) {
      throw new Error('Invalid category');
    }
    const plainName = normalizeImportedText(c.name).trim();
    if (!plainName) throw new Error('Empty category name');
    catOldIds[i] = typeof c.id === 'number' ? c.id : undefined;
    catItems[i] = {
      type: asEntryType(c.type),
      name: encrypt(plainName),
      isDefault: c.isDefault,
      icon: c.icon,
    };
  }

  const rawEvents = (d.events as unknown[] | undefined) ?? [];
  const eventItems: EventItem[] = new Array(rawEvents.length);
  const eventOldIds: Array<number | undefined> = new Array(rawEvents.length);
  for (let i = 0; i < rawEvents.length; i++) {
    const ev = rawEvents[i] as Record<string, unknown> | null;
    if (
      !ev ||
      typeof ev !== 'object' ||
      typeof ev.name !== 'string' ||
      typeof ev.startDate !== 'string' ||
      typeof ev.endDate !== 'string' ||
      !DATE_RE.test(ev.startDate) ||
      !DATE_RE.test(ev.endDate) ||
      ev.startDate > ev.endDate
    ) {
      throw new Error('Invalid event');
    }
    const plainName = normalizeImportedText(ev.name).trim();
    if (!plainName) throw new Error('Empty event name');
    eventOldIds[i] = typeof ev.id === 'number' ? ev.id : undefined;
    eventItems[i] = { name: encrypt(plainName), startDate: ev.startDate, endDate: ev.endDate };
  }

  const groupCounters = new Map<string, number>();
  const recordItems: RecordItem[] = new Array(d.records.length);
  for (let i = 0; i < d.records.length; i++) {
    const r = d.records[i] as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') throw new Error('Invalid record');
    const type = asEntryType(r.type);
    const rawAmount = typeof r.amount === 'number' ? String(r.amount) : r.amount;
    if (
      typeof rawAmount !== 'string' ||
      !isFiniteNum(r.categoryId) ||
      typeof r.date !== 'string' ||
      !DATE_RE.test(r.date) ||
      !isFiniteNum(r.timestamp) ||
      (r.note !== undefined && typeof r.note !== 'string') ||
      (r.eventId !== undefined && !isFiniteNum(r.eventId)) ||
      (r.order !== undefined && !isFiniteNum(r.order))
    ) {
      throw new Error('Invalid record fields');
    }
    const plainAmount = normalizeImportedText(rawAmount).trim();
    const num = Number(plainAmount);
    if (!plainAmount || !Number.isFinite(num) || num <= 0) throw new Error('Invalid amount');

    const groupKey = `${type}:${r.date}`;
    const nextIdx = (groupCounters.get(groupKey) ?? 0) + 1;
    groupCounters.set(groupKey, nextIdx);

    recordItems[i] = {
      type,
      amount: encrypt(plainAmount),
      categoryId: r.categoryId,
      note: encrypt(typeof r.note === 'string' ? normalizeImportedText(r.note) : ''),
      date: r.date,
      timestamp: r.timestamp,
      eventId: r.eventId as number | undefined,
      order: isFiniteNum(r.order) ? r.order : nextIdx * 1000,
    };
  }

  await db.transaction('rw', db.categories, db.records, db.events, async () => {
    await Promise.all([db.categories.clear(), db.records.clear(), db.events.clear()]);

    const [newCatIds, newEventIds] = await Promise.all([
      catItems.length ? db.categories.bulkAdd(catItems, { allKeys: true }) : Promise.resolve([]),
      eventItems.length ? db.events.bulkAdd(eventItems, { allKeys: true }) : Promise.resolve([]),
    ]);

    const catIdMap = new Map<number, number>();
    for (let i = 0; i < catOldIds.length; i++) {
      if (catOldIds[i] !== undefined) catIdMap.set(catOldIds[i]!, newCatIds[i]);
    }
    const eventIdMap = new Map<number, number>();
    for (let i = 0; i < eventOldIds.length; i++) {
      if (eventOldIds[i] !== undefined) eventIdMap.set(eventOldIds[i]!, newEventIds[i]);
    }

    if (recordItems.length) {
      for (let i = 0; i < recordItems.length; i++) {
        const rec = recordItems[i];
        rec.categoryId = catIdMap.get(rec.categoryId) ?? rec.categoryId;
        if (rec.eventId !== undefined) rec.eventId = eventIdMap.get(rec.eventId);
      }
      await db.records.bulkAdd(recordItems);
    }
  });
}
