import test from 'node:test';
import assert from 'node:assert/strict';
import { dateInTimeZone, addDaysToDateOnly } from '../src/lib/date-only.mjs';

test('formats a date using the requested business timezone instead of UTC',()=>{
 assert.equal(dateInTimeZone(new Date('2026-11-30T18:30:00.000Z'),'Asia/Dhaka'),'2026-12-01');
});

test('moves date-only report ranges without a UTC day shift',()=>{
 assert.equal(addDaysToDateOnly('2026-12-01',-6),'2026-11-25');
 assert.equal(addDaysToDateOnly('2026-12-01',-29),'2026-11-02');
});
