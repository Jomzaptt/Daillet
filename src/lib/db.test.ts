import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, db, initializeDb, getNextOrder, moveRecord, reorderRecords } from './db';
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
    
    expect(categories.length).toBeGreaterThan(0);
    
    const expenses = categories.filter(c => c.type === 'expense');
    expect(expenses.length).toBe(6);
    expect(decrypt(expenses[0].name)).toBe('食');
    
    const incomes = categories.filter(c => c.type === 'income');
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
      timestamp: Date.now()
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
      endDate: '2023-10-07'
    });

    const event = await db.events.get(eventId);
    expect(event).toBeDefined();
    expect(decrypt(event!.name)).toBe('Trip');
  });

  it('should compute next order for a new record', async () => {
    await initializeDb();
    const next = await getNextOrder('expense', '2023-10-01');
    expect(next).toBe(1);
  });

  it('should compute next order after existing records', async () => {
    await initializeDb();
    await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 5
    });

    const next = await getNextOrder('expense', '2023-10-01');
    expect(next).toBe(6);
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
      order: 1
    });
    const id2 = await db.records.add({
      type: 'expense',
      amount: encrypt('20'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 2000,
      order: 2
    });

    await moveRecord('expense', '2023-10-01', id2, -1);

    const first = await db.records.get(id1);
    const second = await db.records.get(id2);
    expect(first!.order).toBe(2);
    expect(second!.order).toBe(1);
  });

  it('should reorder records by drag and drop', async () => {
    await initializeDb();
    const id1 = await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 1000
    });
    const id2 = await db.records.add({
      type: 'expense',
      amount: encrypt('20'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 2000,
      order: 2000
    });
    const id3 = await db.records.add({
      type: 'expense',
      amount: encrypt('30'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 3000,
      order: 3000
    });

    await reorderRecords('expense', '2023-10-01', id1, id3);

    const first = await db.records.get(id1);
    const second = await db.records.get(id2);
    const third = await db.records.get(id3);
    expect(first!.order).toBe(3000);
    expect(second!.order).toBe(1000);
    expect(third!.order).toBe(2000);
  });

  it('should ignore invalid drag and drop targets', async () => {
    await initializeDb();
    const id1 = await db.records.add({
      type: 'expense',
      amount: encrypt('10'),
      categoryId: 1,
      note: encrypt(''),
      date: '2023-10-01',
      timestamp: 1000,
      order: 1000
    });

    await reorderRecords('expense', '2023-10-01', id1, id1);
    const record = await db.records.get(id1);
    expect(record!.order).toBe(1000);
  });
});
