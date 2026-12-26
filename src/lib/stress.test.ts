import { describe, it, expect, beforeEach } from 'vitest';
import { db, encrypt, initializeDb } from './db';
import 'fake-indexeddb/auto';

describe('Stress Test', () => {
  beforeEach(async () => {
    await initializeDb();
  });

  it('should efficiently process 5 years of daily records', async () => {
    const records = [];
    let currentTimestamp = Date.UTC(2022, 0, 1);

    for (let i = 0; i < 5475; i++) {
      const dateStr = new Date(currentTimestamp).toISOString().slice(0, 10);
      records.push({
        type: 'expense' as const,
        amount: encrypt((Math.random() * 100 + 1).toFixed(2)),
        categoryId: (i % 6) + 1,
        note: encrypt('stress test'),
        date: dateStr,
        timestamp: currentTimestamp,
      });
      currentTimestamp += 8 * 60 * 60 * 1000;
    }

    const startInsert = performance.now();
    await db.records.bulkAdd(records);
    const insertTime = performance.now() - startInsert;
    expect(insertTime).toBeLessThan(5000);

    const startQuery = performance.now();
    const monthRecords = await db.records.where('date').between('2024-01-01', '2024-01-31', true, true).toArray();
    const queryTime = performance.now() - startQuery;
    expect(monthRecords.length).toBeGreaterThan(0);
    expect(queryTime).toBeLessThan(1000);

    const startFullQuery = performance.now();
    const allExpenses = await db.records.where('type').equals('expense').toArray();
    const fullQueryTime = performance.now() - startFullQuery;
    expect(allExpenses.length).toBe(records.length);
    expect(fullQueryTime).toBeLessThan(2000);
  });
});
