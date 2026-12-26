import Dexie, { Table } from 'dexie';
import CryptoJS from 'crypto-js';

// Encryption key (in a real app this would be user-provided or derived from a password)
// For this demo, we generate a random key on first launch and store it in localStorage.
const isBrowser = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

function generateSecretKey(): string {
  return CryptoJS.lib.WordArray.random(32).toString();
}

const storedKey = isBrowser ? window.localStorage.getItem('daillet_secret_key') : null;
const SECRET_KEY = isBrowser ? (storedKey || generateSecretKey()) : 'test-secret-key';
if (isBrowser && !storedKey) {
  window.localStorage.setItem('daillet_secret_key', SECRET_KEY);
}

export function encrypt(data: string): string {
  return CryptoJS.AES.encrypt(data, SECRET_KEY).toString();
}

export function decrypt(ciphertext: string): string {
  try {
    const bytes = CryptoJS.AES.decrypt(ciphertext, SECRET_KEY);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (e) {
    console.error("Failed to decrypt data", e);
    return "";
  }
}

export interface Category {
  id?: number;
  type: 'expense' | 'income';
  name: string; // encrypted
  isDefault: boolean;
  icon: string;
}

export interface RecordItem {
  id?: number;
  type: 'expense' | 'income';
  amount: string; // encrypted number
  categoryId: number;
  note: string; // encrypted string
  date: string; // YYYY-MM-DD
  timestamp: number;
  eventId?: number; // for special events
  order?: number; // manual sort order within the same [type+date]
}

export interface EventItem {
  id?: number;
  name: string; // encrypted
  startDate: string;
  endDate: string;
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
      events: '++id'
    });
    this.version(2).stores({
      categories: '++id, type',
      records: '++id, type, date, categoryId, eventId, [type+date]',
      events: '++id'
    });
    this.version(3).stores({
      categories: '++id, type',
      records: '++id, type, date, categoryId, eventId, [type+date]',
      events: '++id'
    }).upgrade(async (tx) => {
      const records = await tx.table('records').toArray();
      const updates = records
        .filter((r: RecordItem) => r.order === undefined)
        .map((r: RecordItem) => ({
          key: r.id!,
          changes: { order: r.timestamp }
        }));
      if (updates.length > 0) {
        await tx.table('records').bulkUpdate(updates);
      }
    });
  }
}

export const db = new DailletDB();

// Default categories
export const DEFAULT_EXPENSE_CATEGORIES = ['食', '住', '行', '饮', '玩', '买'];
export const DEFAULT_INCOME_CATEGORIES = ['工资', '红包', '兼职', '生活费', '股票基金'];

export async function initializeDb() {
  const count = await db.categories.count();
  if (count === 0) {
    const expenses = DEFAULT_EXPENSE_CATEGORIES.map(name => ({
      type: 'expense' as const,
      name: encrypt(name),
      isDefault: true,
      icon: 'Wallet'
    }));

    const incomes = DEFAULT_INCOME_CATEGORIES.map(name => ({
      type: 'income' as const,
      name: encrypt(name),
      isDefault: true,
      icon: 'Banknote'
    }));

    await db.categories.bulkAdd([...expenses, ...incomes]);
  }
}

export async function getNextOrder(type: 'expense' | 'income', date: string): Promise<number> {
  const records = await db.records.where('[type+date]').equals([type, date]).toArray();
  const maxOrder = records.reduce((max, r) => Math.max(max, r.order ?? r.timestamp), 0);
  return maxOrder + 1;
}

export async function moveRecord(
  type: 'expense' | 'income',
  date: string,
  id: number,
  direction: -1 | 1
): Promise<void> {
  const records = await db.records
    .where('[type+date]')
    .equals([type, date])
    .sortBy('order');

  const index = records.findIndex(r => r.id === id);
  if (index === -1) return;

  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= records.length) return;

  const current = records[index];
  const target = records[targetIndex];

  await db.records.bulkUpdate([
    { key: current.id!, changes: { order: target.order } },
    { key: target.id!, changes: { order: current.order } }
  ]);
}

export async function reorderRecords(
  type: 'expense' | 'income',
  date: string,
  activeId: number,
  overId: number
): Promise<void> {
  const records = await db.records
    .where('[type+date]')
    .equals([type, date])
    .sortBy('order');

  const activeIndex = records.findIndex(r => r.id === activeId);
  const overIndex = records.findIndex(r => r.id === overId);
  if (activeIndex === -1 || overIndex === -1 || activeIndex === overIndex) return;

  const reordered = [...records];
  const [moved] = reordered.splice(activeIndex, 1);
  reordered.splice(overIndex, 0, moved);

  const updates = reordered
    .map((r, index) => ({
      key: r.id!,
      changes: { order: (index + 1) * 1000 }
    }))
    .filter(u => {
      const original = records.find(r => r.id === u.key);
      return original?.order !== u.changes.order;
    });

  if (updates.length > 0) {
    await db.records.bulkUpdate(updates);
  }
}
