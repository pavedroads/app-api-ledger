import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import pg from 'pg'
import { payment } from './entries.ts'
import { startPostgres } from './postgres.ts'

const postgres = await startPostgres({ after })
process.env.DB_URL = postgres.urlOf('api')
const { closeDatabase, makeTables, query } = await import('../src/platform/database.ts')
const { write } = await import('../src/book/write.ts')
const { balances } = await import('../src/book/balances.ts')
await makeTables()
after(closeDatabase)

test('The program tries to change the book', async t => {
  await write(query, payment(1, { amount: 1250, fee: 22 }))
  await query("insert into bank_figures (day, balance) values ('2026-12-22', 1250)")
  const everything = () => query('select to_json(entries) from entries union all select to_json(bank_figures) from bank_figures')
  const before = await everything()

  for (const component of ['api', 'daily-check']) {
    const login = new pg.Client({ connectionString: postgres.urlOf(component) })
    await login.connect()
    for (const sql of [
      "update entries set lines = '{\"bank\": 0}'",
      "update entries set at = now() where entry = 'payment:pay_0000000000000001'",
      'delete from entries',
      'truncate entries',
      "insert into entries (entry, at, lines) select entry, at, lines from entries on conflict (entry) do update set at = now()",
      'merge into entries using (select 1) on true when matched then delete',
      'update bank_figures set balance = 0',
      'delete from bank_figures',
      'truncate bank_figures'
    ]) await t.test(`${component}: ${sql}`, () => assert.rejects(login.query(sql), { code: '42501' }))        // permission denied
    await login.end()
  }
  assert.deepEqual(await everything(), before)
  assert.equal(await write(query, payment(2, { amount: 1000 })), true, 'it may still add')
  assert.equal((await balances())[0].owed, 2228, 'and read')
})

test('the database itself refuses an entry that does not add up, is empty, or has parts of a penny', async () => {
  for (const [lines, code] of [['{"bank": 1250, "fees": -1249}', '23514'], ['{}', '23514'], ['{"bank": 0.5, "fees": -0.5}', '22P02']])
    await assert.rejects(query('insert into entries (entry, at, lines) values ($1, now(), $2)', ['payment:pay_0000000000000003', lines]), { code })
})
