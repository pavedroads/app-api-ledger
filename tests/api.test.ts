import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, beforeEach, test, type TestContext } from 'node:test'
import { startDatabase } from './database.ts'
import { CALLER_KEYS, callersOf } from './callers.ts'
import { CORNER_CAFE, FLOWER_SHOP, payment, payout, refund } from './entries.ts'
import { start } from './start.ts'

process.env.DB_URL = await startDatabase({ after })
const { closeDatabase, query } = await import('../src/platform/database.ts')
const api = await start({ after } as TestContext, 'api', { CALLER_KEYS })
const ledger = callersOf(api.address)
after(closeDatabase)

const coffee = payment(1, { amount: 1250, fee: 22 })
const inTheBook = () => query('select entry, lines from entries order by entry')
const owedTo = async (business: string) => (await ledger('payouts', `GET /balances/${business}`)).body.owed
beforeEach(() => query('truncate entries, bank_figures, answers'))        // the user of this small database may do that, our programs may not

test('The same payment twice', async () => {
  const first = await ledger('payments', 'POST /entries', coffee, 'one')
  assert.deepEqual(first, { status: 201, body: { entry: coffee.entry } })
  assert.deepEqual(await ledger('payments', 'POST /entries', coffee, 'one'), { status: 200, body: first.body })
  assert.deepEqual(await ledger('payments', 'POST /entries', { ...coffee, lines: coffee.lines.toReversed() }, 'two'), { status: 200, body: first.body })
  assert.equal(await owedTo(CORNER_CAFE), 1228)
})

test('Another entry with the same name', async () => {
  await ledger('payments', 'POST /entries', coffee, 'one')
  const before = await inTheBook()
  for (const other of [payment(1, { amount: 1300, fee: 22 }), payment(1, { amount: 1250, fee: 22, business: FLOWER_SHOP }), { ...coffee, at: '2026-12-21T12:00:01Z' }]) {
    const { status, body } = await ledger('payments', 'POST /entries', other, 'two')
    assert.equal(status, 409)
    assert.match(body.message, /^Nothing was written\. The book has another entry called payment:pay_0000000000000001/)
    assert.match(body.page, /^https:/)
  }
  assert.deepEqual(await inTheBook(), before)
})

test('One key for two entries', async () => {
  await ledger('payments', 'POST /entries', coffee, 'one')
  assert.equal((await ledger('payments', 'POST /entries', payment(2, { amount: 300 }), 'one')).status, 409)
  assert.equal((await ledger('refunds', 'POST /entries', refund(1, { amount: 300 }), 'one')).status, 201, 'the key of somebody else is another key')
  assert.equal((await ledger('payments', 'POST /entries', payment(2, { amount: 300 }))).status, 400, 'without a key')
})

test('the version before and this one know the same calls, because both answer while a release goes on', async () => {
  const { body } = await ledger('payments', 'POST /entries', coffee, 'one')
  const [{ digest }] = await query('select digest from answers')
  assert.equal(digest, createHash('sha256').update(JSON.stringify(coffee)).digest('hex'), 'the version before compares this and nothing else')
  await query('update answers set call = null')                    // so it looks when the version before gave the answer
  assert.deepEqual(await ledger('payments', 'POST /entries', coffee, 'one'), { status: 200, body })
})

test('Twenty pence are missing', async () => {
  const { lines: [bank, business] } = payment(1, { amount: 1250, fee: 20 })
  const { status, body } = await ledger('payments', 'POST /entries', { ...coffee, lines: [bank, business] }, 'one')
  assert.equal(status, 422)
  assert.match(body.message, /they are off by £0\.20/)
  assert.deepEqual(await inTheBook(), [])
})

test('Refunds wants to read', async () => {
  for (const what of ['GET /balances', `GET /balances/${CORNER_CAFE}`]) {
    const { status, body } = await ledger('refunds', what)
    assert.equal(status, 403)
    assert.match(body.message, /openTo: \{refunds: \[read\]\}/)
  }
  assert.equal((await ledger('merchant-app', 'POST /entries', coffee, 'one')).status, 403)
  assert.equal((await fetch(`${api.address}/balances`)).status, 403, 'without a pass')
  assert.deepEqual(await inTheBook(), [])
})

test('A day of the Corner Café', async () => {
  const owed = [{ business: CORNER_CAFE, owed: 2000, currency: 'GBP' }, { business: FLOWER_SHOP, owed: 700, currency: 'GBP' }]
  await ledger('payments', 'POST /entries', payment(1, { amount: 1530, fee: 30 }), 'pay 1')
  await ledger('payments', 'POST /entries', payment(2, { amount: 1020, fee: 20 }), 'pay 2')
  await ledger('payments', 'POST /entries', payment(3, { amount: 720, fee: 20, business: FLOWER_SHOP }), 'pay 3')
  await ledger('refunds', 'POST /entries', refund(1, { amount: 500 }), 'ref 1')
  assert.deepEqual((await ledger('payouts', 'GET /balances')).body, { balances: owed })
  await ledger('payouts', 'POST /entries', payout(1, { amount: 2000 }), 'out 1')
  assert.deepEqual((await ledger('payouts', 'GET /balances')).body, { balances: owed.slice(1) }, 'nothing is owed to the café any more')
  await ledger('refunds', 'POST /entries', refund(2, { amount: 300 }), 'ref 2')
  assert.deepEqual((await ledger('payouts', `GET /balances/${CORNER_CAFE}`)).body, { business: CORNER_CAFE, owed: -300, currency: 'GBP' }, 'now the café owes us')
  assert.deepEqual((await ledger('payouts', 'GET /balances')).body, { balances: owed.slice(1) })
  assert.equal(await owedTo('biz_nobodyknows00003'), 0)
  assert.equal((await ledger('payouts', 'GET /balances/corner-cafe')).status, 404)
})

test('The bank speaks twice about one day', async () => {
  const tell = (balance: unknown, key: string, day: unknown = '2026-12-28') => ledger('payouts', 'POST /bank-figures', { day, balance }, key)
  assert.deepEqual(await tell(1250, 'one'), { status: 201, body: { day: '2026-12-28', balance: 1250 } })
  assert.equal((await tell(1250, 'one')).status, 200)
  assert.equal((await tell(1300, 'one')).status, 409)
  assert.equal((await tell(1300, 'two')).status, 201)
  assert.deepEqual(await query('select balance from bank_figures order by said'), [{ balance: '1250' }, { balance: '1300' }])
  for (const balance of [12.5, '1250', undefined]) assert.equal((await tell(balance, 'three')).status, 422)
  for (const day of ['2026-02-30', '0000-01-01', 'Monday', 20261228]) assert.equal((await tell(1250, 'three', day)).status, 422)
})

test('The figure of the bank comes a minute late', async () => {
  const said = new Date(Date.now() - 60_000).toISOString(), tell = (at: unknown, key: string) => ledger('payouts', 'POST /bank-figures', { day: '2026-12-28', balance: 1250, at }, key)
  assert.equal((await tell(said, 'one')).status, 201)
  assert.equal((await tell(said, 'two')).status, 201, 'two runs asked the bank in the same moment')
  assert.deepEqual(await query('select said from bank_figures'), [{ said: new Date(said) }])
  assert.equal((await tell('2099-01-01T00:00:00Z', 'three')).status, 201)
  assert.deepEqual(await query('select 1 as one from bank_figures where said > now()'), [], 'nobody speaks from the future, or it would be the last word for ever')
  assert.equal((await tell('yesterday', 'four')).status, 422)
})

test('Payments speaks for the bank', async () => {
  for (const who of ['payments', 'refunds']) {
    const { status, body } = await ledger(who, 'POST /bank-figures', { day: '2026-12-28', balance: 1250 }, 'one')
    assert.equal(status, 403)
    assert.match(body.message, new RegExp(`openTo: \\{${who}: \\[bank\\]\\}`))
  }
  assert.deepEqual(await query('select balance from bank_figures'), [])
})

test('it says that it is ready, and prints nothing about whose money it is', async () => {
  await ledger('payments', 'POST /entries', coffee, 'one')
  assert.equal((await fetch(`${api.address}/ready`)).status, 200)
  assert.ok(api.lines.some(line => line.event === 'call' && line.route === 'POST /entries' && line.caller === 'payments'))
  assert.doesNotMatch(JSON.stringify(api.lines), /biz_|1250/)
})
