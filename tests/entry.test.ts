import assert from 'node:assert/strict'
import { test } from 'node:test'
import { entryIn } from '../src/book/entry.ts'
import { Refused } from '../src/platform/callers.ts'
import { payment } from './entries.ts'

const good = payment(1, { amount: 1250, fee: 20 })
const refuses = (body: unknown, words: RegExp) =>
  assert.throws(() => entryIn(body), error => error instanceof Refused && error.status === 422 && words.test(error.message), JSON.stringify(body))

test('an entry comes out as it went in, and nothing else of the call gets into the book', () => {
  assert.deepEqual(entryIn({ ...good, customer: 'somebody' }), good)
  assert.deepEqual(entryIn({ ...good, lines: good.lines.map(line => ({ ...line, note: 'a word' })) }), good)
})

test('lines that do not add up are refused, and the answer says by how much', () => {
  refuses({ ...good, lines: good.lines.slice(0, 2) }, /^Nothing was written\. The lines have to add up to nought, and they are off by £0\.20\.$/)
})

test('a line of nought is a line, because a very small payment can be all fee', () => {
  assert.ok(entryIn(payment(1, { amount: 5, fee: 5 })))
})

test('an entry that lacks something says what', () => {
  for (const nothing of [undefined, null, 'payment', [], {}]) refuses(nothing, /name of what happened/)
  for (const entry of ['payment', 'pay_0000000000000001', 'payment:pay_1', 'payment:pay_000000000000000A', 'a coffee for Ada', [good.entry]])
    refuses({ ...good, entry }, /name of what happened/)
  for (const at of [undefined, 0, 'today', '2026-12-25', '2026-12-25T03:10:00', '2026-12-25T03:10:00+01:00', '2026-02-30T03:10:00Z', '0000-12-25T03:10:00Z'])
    refuses({ ...good, at }, /"at"/)
  for (const lines of [undefined, {}, [], [{ account: 'bank', amount: 0 }]]) refuses({ ...good, lines }, /at least two "lines"/)
})

test('a line that lacks something says which one it is', () => {
  const [bank, ...others] = good.lines
  for (const account of [undefined, 'cash', 'biz_1', 'Bank', ['bank']]) refuses({ ...good, lines: [...others, { ...bank, account }] }, /Line 3 has no account/)
  for (const amount of [undefined, null, '1250', 12.5, NaN, 2 ** 53]) refuses({ ...good, lines: [...others, { ...bank, amount }] }, /Line 3 needs its amount in whole pence/)
  refuses({ ...good, lines: [bank, null] }, /Line 2 has no account/)
  refuses({ ...good, lines: [bank, bank] }, /Two lines name the account bank/)
})
