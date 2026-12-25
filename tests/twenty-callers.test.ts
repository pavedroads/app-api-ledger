// The hardest promise of the ledger, played against a real PostgreSQL: once or not at all, never half, whatever stops in the middle.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import type { Entry } from '../src/book/entry.ts'
import { CALLER_KEYS, callersOf } from './callers.ts'
import { CORNER_CAFE, FLOWER_SHOP, payment, refund } from './entries.ts'
import { startPostgres } from './postgres.ts'
import { start } from './start.ts'

const ENTRIES = Array.from({ length: 60 }, (_, n) => n % 10 === 9
  ? refund(n, { amount: 50 + n })
  : payment(n, { amount: 1000 + n, fee: 20, business: n % 2 ? CORNER_CAFE : FLOWER_SHOP }))

test('Twenty callers at once, and a restart in the middle', { timeout: 60_000 }, async t => {
  const postgres = await startPostgres(t)
  const startCopy = () => start(t, 'api', { DB_URL: postgres.urlOf('api'), CALLER_KEYS })
  const copies = await Promise.all([startCopy(), startCopy()])        // two copies, as in production. Both want to make the tables first
  const answers = { new: new Map<string, number>(), heard: 0, lost: 0 }

  /** Sends one entry until an answer comes that says it is there, as a worker would. */
  async function send(entry: Entry, key: string): Promise<void> {
    for (;;) {
      const copy = copies[Math.floor(Math.random() * copies.length)]
      const answer = await callersOf(copy.address)('payments', 'POST /entries', entry, key).catch(() => undefined)
      if (answer?.status === 201) answers.new.set(entry.entry, (answers.new.get(entry.entry) ?? 0) + 1)
      if (answer && answer.status < 300) return void answers.heard++
      assert.ok(!answer || answer.status >= 500, `an entry that is right was refused with ${answer?.status}`)
      answers.lost++
      await wait(50)
    }
  }
  // Half of the callers are the same worker that asks again with the same key. The others come with a key of their own.
  const callers = Promise.all(Array.from({ length: 20 }, async (_, caller) => {
    for (const entry of ENTRIES.toSorted(() => Math.random() - 0.5)) await send(entry, caller % 2 ? `${caller} ${entry.entry}` : entry.entry)
  }))

  while (answers.heard < 200) await wait(5)
  copies[0].program.kill('SIGKILL')
  copies[0] = await startCopy()
  while (answers.heard < 500) await wait(5)
  await postgres.fallOver()
  await callers

  assert.equal(answers.heard, 20 * ENTRIES.length)
  assert.ok(answers.lost > 0, 'nothing went wrong in the middle, so this test proved nothing')
  assert.ok([...answers.new.values()].every(times => times === 1), 'an entry was new for more than one caller')

  process.env.DB_URL = postgres.urlOf('api')
  const { closeDatabase, query } = await import('../src/platform/database.ts')
  t.after(closeDatabase)
  const book = await query('select entry, lines from entries order by entry')
  const sent = ENTRIES.map(({ entry, lines }) => ({ entry, lines: Object.fromEntries(lines.map(({ account, amount }) => [account, amount])) }))
  assert.deepEqual(book, sent.sort((one, other) => one.entry < other.entry ? -1 : 1), 'each entry is there once, with all its lines')
  t.diagnostic(`${answers.heard} answers for ${ENTRIES.length} entries, ${answers.lost} calls were lost and sent again`)
})
