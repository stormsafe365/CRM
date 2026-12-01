// Owner 12/1/26 (layout D): the latest note shows in full with its date, the two before it on one line each; automatic
// entries never push a note out.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { latestTouches, noteWhen, noteDay, noteAgo, oneLine, TYPE_LABEL } from '../src/lib/latestNotes.js'

const iso = (y, mo, d, h = 9, mi = 5) => new Date(y, mo - 1, d, h, mi).toISOString()

test('only logged touches (note / call / email / meeting), newest first, three at most', () => {
  const acts = [
    { id: 1, type: 'note', body: 'oldest', created_at: iso(2026, 11, 20) },
    { id: 2, type: 'status_change', body: 'Stage -> Quote Sent', created_at: iso(2026, 11, 30) },
    { id: 3, type: 'call', body: 'Kevin called', created_at: iso(2026, 12, 1) },
    { id: 4, type: 'follow_up_set', created_at: iso(2026, 12, 1, 11) },
    { id: 5, type: 'email', body: 'sent the quote', created_at: iso(2026, 11, 28) },
    { id: 6, type: 'meeting', body: 'site visit', created_at: iso(2026, 11, 24) },
    { id: 7, type: 'quote_created', created_at: iso(2026, 12, 1, 12) },
  ]
  assert.deepEqual(latestTouches(acts).map((a) => a.id), [3, 5, 6])
  assert.deepEqual(latestTouches(acts, 10).map((a) => a.id), [3, 5, 6, 1])
  assert.deepEqual(latestTouches([]), [])
  assert.deepEqual(latestTouches(null), [])
  assert.deepEqual(latestTouches([{ type: 'status_change', created_at: iso(2026, 12, 1) }]), [])
})

test('the date + time read the way the owner reads them (local clock, year only when it is another year)', () => {
  const now = new Date(2026, 11, 1, 15, 0)
  assert.equal(noteWhen(iso(2026, 12, 1, 10, 42), now), 'Dec 1 · 10:42 AM')
  assert.equal(noteWhen(iso(2026, 11, 28, 0, 5), now), 'Nov 28 · 12:05 AM')
  assert.equal(noteWhen(iso(2026, 11, 28, 21, 30), now), 'Nov 28 · 9:30 PM')
  assert.equal(noteWhen(iso(2025, 12, 31, 12, 0), now), 'Dec 31, 2025 · 12:00 PM')
  assert.equal(noteDay(iso(2026, 11, 24), now), 'Nov 24')
  assert.equal(noteWhen('not a date', now), '')
})

test('today / yesterday / days ago by calendar day - a 9 PM note is not "today" the next morning', () => {
  const now = new Date(2026, 11, 2, 8, 0)
  assert.equal(noteAgo(iso(2026, 12, 2, 7, 59), now), 'today')
  assert.equal(noteAgo(iso(2026, 12, 1, 21, 0), now), 'yesterday')
  assert.equal(noteAgo(iso(2026, 11, 28), now), '4 days ago')
  assert.equal(noteAgo(iso(2026, 11, 20), now), '')
})

test('earlier touches fold to one line; labels', () => {
  assert.equal(oneLine('Wants it before\nhurricane   season.\n\nPad is poured'), 'Wants it before hurricane season. Pad is poured')
  assert.equal(oneLine(null), '')
  assert.equal(TYPE_LABEL.call, 'Call')
})
