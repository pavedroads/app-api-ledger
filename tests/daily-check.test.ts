import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { text } from 'node:stream/consumers'
import { after, beforeEach, test } from 'node:test'
import { startDatabase } from './database.ts'
import type { Entry } from '../src/book/entry.ts'
import { payment, payout, refund } from './entries.ts'

process.env.DB_URL = await startDatabase({ after })
const { closeDatabase, makeTables, query } = await import('../src/platform/database.ts')
const { write } = await import('../src/book/write.ts')
await makeTables()
after(closeDatabase)
beforeEach(() => query('truncate entries, bank_figures'))        // the user of this small database may do that, our programs may not

/** Starts the job as the platform does. It is well when the program ends with 0, and the sentence is what it prints. */
async function dailyCheck() {
  const job = spawn(process.execPath, ['src/main.ts', 'daily-check'], { stdio: ['ignore', 'pipe', 'inherit'] })
  const [printed, [code]] = await Promise.all([text(job.stdout), once(job, 'exit')])
  const lines = printed.trim().split('\n').map(line => JSON.parse(line))
  const [{ event: sentence, level, count }] = lines.filter(line => !['started', 'ended'].includes(line.event))
  assert.equal(level, code === 0 ? 'info' : 'error')
  return { well: code === 0, sentence, count }
}
/** An entry that came into the book when it happened, or later, as you say. */
async function wrote(entry: Entry, written = entry.at) {
  await write(query, entry)
  await query('update entries set written = $2 where entry = $1', [entry.entry, written])
}
const theBankSays = (balance: number, said = '2026-12-22T02:31:00Z') =>
  query("insert into bank_figures (said, day, balance) values ($1, '2026-12-22', $2)", [said, balance])

test('Everything is right', async () => {
  await wrote(payment(1, { amount: 126250, fee: 1767 }))
  await wrote(refund(1, { amount: 1250 }))
  await theBankSays(125000)
  const sentence = 'Every entry adds up to nought, and the bank has exactly what our book says: £1,250.00 on 22 December.'
  assert.deepEqual(await dailyCheck(), { well: true, count: 2, sentence })
})

test('Money is missing at the bank', async () => {
  await wrote(payment(1, { amount: 125000, fee: 1755 }))
  await theBankSays(123750)
  const sentence = 'The bank has £12.50 less than our book: on 22 December it said £1,237.50, and our account bank held £1,250.00.'
  assert.deepEqual(await dailyCheck(), { well: false, count: 1, sentence })
  await theBankSays(125001, '2026-12-22T09:00:00Z')
  assert.equal((await dailyCheck()).sentence, 'The bank has £0.01 more than our book: on 22 December it said £1,250.01, and our account bank held £1,250.00.')
})

test('The bank has not spoken yet', async () => {
  assert.deepEqual(await dailyCheck(), { well: true, count: 0, sentence: 'Every entry adds up to nought, and the bank has not told us a figure yet.' })
})

test('An entry does not add up', async () => {
  await query('alter table entries drop constraint entries_lines_check')        // the wall that keeps such an entry out
  await wrote(payment(1, { amount: 1000 }))
  await query("update entries set lines = jsonb_set(lines, '{bank}', '980')")
  assert.deepEqual(await dailyCheck(), { well: false, count: 1, sentence: 'The entry payment:pay_0000000000000001 does not add up to nought, it is off by £0.20.' })
  await wrote(payment(2, { amount: 1000 }))
  await query("update entries set lines = jsonb_set(lines, '{bank}', '980')")
  assert.equal((await dailyCheck()).sentence, '2 entries do not add up to nought, they are off by £0.40 together, and the oldest is payment:pay_0000000000000001.')
  await query('truncate entries')
  await query("alter table entries add constraint entries_lines_check check (lines <> '{}' and total(lines) = 0)")
})

test('Customers pay between the payout and the check', async () => {
  await wrote(payment(1, { amount: 3000, at: '2026-12-21T18:00:00Z' }))
  await wrote(payout(1, { amount: 2500, at: '2026-12-22T02:30:59Z' }))
  await theBankSays(500)
  await wrote(payment(2, { amount: 900, at: '2026-12-22T04:00:00Z' }))
  assert.match((await dailyCheck()).sentence, /exactly what our book says: £5\.00 on 22 December/)
})

test('A refund was on its way', async () => {
  await wrote(payment(1, { amount: 3000, at: '2026-12-21T18:00:00Z' }))
  await wrote(refund(1, { amount: 400, at: '2026-12-22T02:30:55Z' }), '2026-12-22T02:31:02Z')
  await theBankSays(3000)
  const sentence = 'Every entry adds up to nought, and the £4.00 between the bank and our book on 22 December was just on its way.'
  assert.equal((await dailyCheck()).sentence, 'Every entry adds up to nought, and the bank has exactly what our book says: £30.00 on 22 December.')
  await theBankSays(2600, '2026-12-22T02:31:00.5Z')
  assert.deepEqual(await dailyCheck(), { well: true, count: 2, sentence })
  await theBankSays(3001, '2026-12-22T02:31:01Z')
  assert.equal((await dailyCheck()).well, false, 'one penny more than what was on its way')
})

test('The bank forgot a payout', async () => {
  await wrote(payment(1, { amount: 3000, at: '2026-12-21T18:00:00Z' }))
  await wrote(payout(1, { amount: 2500, at: '2026-12-22T02:30:59Z' }))
  await theBankSays(3000)
  assert.match((await dailyCheck()).sentence, /^The bank has £25\.00 more than our book/)
})

test('Started twice', async () => {
  await wrote(payment(1, { amount: 1000 }))
  await theBankSays(1000)
  const everything = () => query('select to_json(entries) from entries union all select to_json(bank_figures) from bank_figures')
  const before = await everything(), first = await dailyCheck()
  assert.deepEqual(await dailyCheck(), first)
  assert.deepEqual(await everything(), before)
})

test('Money is gone, and somebody paid just before', async () => {
  await wrote(payment(1, { amount: 5000, at: '2026-12-21T18:00:00Z' }))
  await wrote(payment(2, { amount: 1234, at: '2026-12-22T02:30:40Z' }), '2026-12-22T02:30:41Z')
  await wrote(payment(3, { amount: 777, at: '2026-12-22T02:30:59Z' }), '2026-12-22T02:31:02Z')
  await theBankSays(5734)
  assert.match((await dailyCheck()).sentence, /^The bank has £5\.00 less than our book/, 'what is in the book already was not on its way, and £7.77 do not explain £5.00')
  await theBankSays(6234 + 777, '2026-12-22T02:31:01Z')
  assert.deepEqual(await dailyCheck(), { well: true, count: 3, sentence: 'Every entry adds up to nought, and the £7.77 between the bank and our book on 22 December was just on its way.' })
})

test('The card processor was silent for an hour', async () => {
  await wrote(payment(1, { amount: 5000, at: '2026-12-21T18:00:00Z' }))
  await wrote(payment(2, { amount: 4321, at: '2026-12-22T01:45:00Z' }), '2026-12-22T02:45:00Z')
  await theBankSays(5000)
  assert.equal((await dailyCheck()).well, true)
})

test('The bank of the customer said no a moment later', async () => {
  const back = refund(1, { amount: 413, at: '2026-12-22T02:30:58Z' })
  await wrote(payment(1, { amount: 5000, at: '2026-12-21T18:00:00Z' }))
  await wrote(back, '2026-12-22T02:30:59Z')
  await theBankSays(5000)
  assert.match((await dailyCheck()).sentence, /^The bank has £4\.13 more than our book/, 'nobody told us yet that it failed')
  await wrote({ entry: back.entry.replace('refund:', 'refund-failed:'), at: '2026-12-22T02:31:04Z', lines: back.lines.map(line => ({ ...line, amount: -line.amount })) }, '2026-12-22T02:31:05Z')
  assert.equal((await dailyCheck()).well, true)
})
