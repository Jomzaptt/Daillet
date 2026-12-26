import { describe, it, expect } from 'vitest';
import CryptoJS from 'crypto-js';
import {
  encrypt,
  decrypt,
  db,
  initializeDb,
  getNextOrder,
  moveRecord,
  reorderRecords,
  exportBackupData,
  importBackupData,
} from './db';
import { aggregateByCategory } from './reportHelpers';
import 'fake-indexeddb/auto';

describe('Database and Encryption', () => {
  it('should encrypt and decrypt correctly', () => {
    const original = '100.50';
    const encrypted = encrypt(original);

    expect(encrypted).not.toBe(original);
    expect(decrypt(encrypted)).toBe(original);
  });

  it('should handle decrypting empty or invalid strings gracefully', () => {
    expect(decrypt('')).toBe('');
    expect(decrypt('invalid-encrypted-string')).toBe('');
  });

  it('should initialize default categories', async () => {
    await initializeDb();
    const categories = await db.categories.toArray();

    expect(categories.length).toBe(11);

    const expenses = categories.filter((c) => c.type === 'expense');
    expect(expenses.length).toBe(6);
    expect(decrypt(expenses[0].name)).toBe('食');

    const incomes = categories.filter((c) => c.type === 'income');
    expect(incomes.length).toBe(5);
    expect(decrypt(incomes[0].name)).toBe('工资');
  });

  it('should add and retrieve a record', async () => {
    await initializeDb();

    await db.records.add({
      type: 'expense',
      amount: encrypt('50.00'),
      categoryId: 1,
      note: encrypt('Lunch'),
      date: '2023-10-01',
      timestamp: Date.now(),
    });

    const records = await db.records.toArray();
    expect(records.length).toBe(1);
    expect(decrypt(records[0].amount)).toBe('50.00');
    expect(decrypt(records[0].note)).toBe('Lunch');
  });

  it('should create and retrieve an event', async () => {
    const eventId = await db.events.add({
      name: encrypt('Trip'),
      startDate: '2023-10-01',
      endDate: '2023-10-07',
    });

    const event = await db.events.get(eventId);
    expect(event).toBeDefined();
    expect(decrypt(event!.name)).toBe('Trip');
  });

  it('should compute next order for new and existing records', async () => {
    await initializeDb();
    expect(await getNextOrder('expense', '2023-10-01')).toBe(1);

    await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 5,
    });

    expect(await getNextOrder('expense', '2023-10-01')).toBe(6);
  });

  it('should swap order between adjacent records', async () => {
    await initializeDb();
    const id1 = await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 1,
    });
    const id2 = await db.records.add({
      type: 'expense',
      amount: encrypt('20'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 2000,
      order: 2,
    });

    await moveRecord('expense', '2023-10-01', id2, -1);

    expect((await db.records.get(id1))!.order).toBe(2);
    expect((await db.records.get(id2))!.order).toBe(1);
  });

  it('should reorder records by drag and drop and ignore no-op drags', async () => {
    await initializeDb();
    const id1 = await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 1000,
    });
    const id2 = await db.records.add({
      type: 'expense',
      amount: encrypt('20'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 2000,
      order: 2000,
    });
    const id3 = await db.records.add({
      type: 'expense',
      amount: encrypt('30'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 3000,
      order: 3000,
    });

    await reorderRecords('expense', '2023-10-01', id1, id3);

    expect((await db.records.get(id1))!.order).toBe(3000);
    expect((await db.records.get(id2))!.order).toBe(1000);
    expect((await db.records.get(id3))!.order).toBe(2000);

    await reorderRecords('expense', '2023-10-01', id1, id1);
    expect((await db.records.get(id1))!.order).toBe(3000);
  });

  it('should preserve categoryId and eventId relationships across export and import when auto-increment shifts', async () => {
    await initializeDb();
    const customCatId = await db.categories.add({
      type: 'expense',
      name: encrypt('数码'),
      isDefault: false,
      icon: 'ShoppingBag',
    });
    const deletedCatId = await db.categories.add({
      type: 'expense',
      name: encrypt('临时'),
      isDefault: false,
      icon: 'Wallet',
    });
    await db.categories.delete(deletedCatId);

    const firstEventId = await db.events.add({
      name: encrypt('旧专题'),
      startDate: '2026-01-01',
      endDate: '2026-01-05',
    });
    await db.events.delete(firstEventId);

    const tripEventId = await db.events.add({
      name: encrypt('日本旅行'),
      startDate: '2026-05-01',
      endDate: '2026-05-07',
    });

    await db.records.add({
      type: 'expense',
      amount: encrypt('299.90'),
      categoryId: customCatId,
      note: encrypt('耳机'),
      date: '2026-05-02',
      timestamp: 1700000000000,
      eventId: tripEventId,
      order: 1000,
    });

    const backup = await exportBackupData();
    await importBackupData(backup);

    const restoredCategories = await db.categories.toArray();
    const restoredCustomCat = restoredCategories.find((c) => decrypt(c.name) === '数码');
    expect(restoredCustomCat).toBeDefined();
    expect(restoredCustomCat!.id).not.toBe(customCatId);

    const restoredEvents = await db.events.toArray();
    expect(restoredEvents.length).toBe(1);
    expect(decrypt(restoredEvents[0].name)).toBe('日本旅行');
    expect(restoredEvents[0].id).not.toBe(tripEventId);

    const restoredRecords = await db.records.toArray();
    expect(restoredRecords.length).toBe(1);
    expect(restoredRecords[0].categoryId).toBe(restoredCustomCat!.id);
    expect(restoredRecords[0].eventId).toBe(restoredEvents[0].id);
    expect(decrypt(restoredRecords[0].amount)).toBe('299.90');
    expect(decrypt(restoredRecords[0].note)).toBe('耳机');
  });

  it('should import legacy desktop ciphertext backups and missing optional fields', async () => {
    const legacyKey = 'daillet-default-secret-key';
    const legacyBackup = {
      categories: [
        {
          id: 10,
          type: 'expense',
          name: CryptoJS.AES.encrypt('餐饮', legacyKey).toString(),
          isDefault: true,
          icon: 'Utensils',
        },
      ],
      records: [
        {
          id: 1,
          type: 'expense',
          amount: CryptoJS.AES.encrypt('42.5', legacyKey).toString(),
          categoryId: 10,
          date: '2026-04-10',
          timestamp: 1700000001000,
          eventId: 999,
        },
      ],
    };

    await importBackupData(legacyBackup);

    const cats = await db.categories.toArray();
    const recs = await db.records.toArray();
    expect(cats.length).toBe(1);
    expect(decrypt(cats[0].name)).toBe('餐饮');
    expect(recs.length).toBe(1);
    expect(recs[0].categoryId).toBe(cats[0].id);
    expect(decrypt(recs[0].amount)).toBe('42.5');
    expect(decrypt(recs[0].note)).toBe('');
    expect(recs[0].eventId).toBeUndefined();
    expect(recs[0].order).toBe(1000);
  });

  it('should reject malformed backups without wiping existing data', async () => {
    await initializeDb();
    const beforeCount = await db.categories.count();

    await expect(
      importBackupData({
        categories: [{ type: 'expense', name: '食', isDefault: true, icon: 'Wallet' }],
        records: [{ type: 'expense', amount: 'Infinity', categoryId: 1, date: '2026-01-01', timestamp: 1 }],
      })
    ).rejects.toThrow();

    expect(await db.categories.count()).toBe(beforeCount);
  });

  it('should localize unknown category label in aggregateByCategory', () => {
    const breakdown = aggregateByCategory(
      [
        {
          id: 1,
          type: 'expense',
          amount: encrypt('80'),
          categoryId: 999,
          note: encrypt(''),
          date: '2026-08-01',
          timestamp: 1,
        },
      ],
      [],
      'Unknown'
    );
    expect(breakdown).toEqual([
      { id: 999, name: 'Unknown', icon: undefined, amount: 80, percentage: 100 },
    ]);
  });
});
