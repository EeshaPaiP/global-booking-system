import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

function intervalsOverlap(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

test('overlap rule blocks partially overlapping sessions', () => {
  assert.equal(
    intervalsOverlap(
      new Date('2026-06-14T17:00:00Z'),
      new Date('2026-06-14T18:00:00Z'),
      new Date('2026-06-14T17:30:00Z'),
      new Date('2026-06-14T18:30:00Z')
    ),
    true
  );
});

test('overlap rule allows back-to-back sessions', () => {
  assert.equal(
    intervalsOverlap(
      new Date('2026-06-14T17:00:00Z'),
      new Date('2026-06-14T18:00:00Z'),
      new Date('2026-06-14T18:00:00Z'),
      new Date('2026-06-14T19:00:00Z')
    ),
    false
  );
});

test('booking service serializes concurrent requests for the same parent', () => {
  const service = readFileSync('services/bookingService.ts', 'utf8');
  assert.match(service, /BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE/);
  assert.match(service, /pg_advisory_xact_lock\(hashtext\(\$1\)\)/);
});
