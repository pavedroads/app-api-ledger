// Reads the whole book for the daily check, and the last word of the bank beside it.
import { query } from '../platform/database.ts'

export type Found = {
  entries: number
  /** Those that do not add up to nought: how many, by how much together, and the oldest one. Without any, the whole book adds up too. */
  wrong?: { count: number; together: number; entry: string; off: number }
  /** What the bank said last, and what our account `bank` held at that moment. */
  bank?: { day: string; said: number; book: number; least: number; most: number }
}

export async function look(): Promise<Found> {
  const [{ entries }] = await query('select count(*) as entries from entries')
  const [wrong] = await query(`
    select entry, total(lines) as off, count(*) over () as count, sum(total(lines)) over () as together
    from entries where total(lines) <> 0 order by written limit 1`)
  const [bank] = await query(BANK)
  return {
    entries: Number(entries),
    wrong: wrong && { count: Number(wrong.count), together: Number(wrong.together), entry: wrong.entry, off: Number(wrong.off) },
    bank: bank && { day: bank.day, said: Number(bank.said), book: Number(bank.book), least: Number(bank.least), most: Number(bank.most) }
  }
}

// The bank spoke at one moment, and payments go on after it. So we look at our account as it was then, also when an entry reached us later.
// What moved in the last minute before may have been on its way to the bank: `least` and `most` are what it could have said without a mistake.
// A payout is never on its way, because the bank speaks after it took the payouts.
const BANK = `
  with figure as (select * from bank_figures order by said desc limit 1),
  moves as (
    select (lines ->> 'bank')::bigint as amount,
           least(at, written) > said - interval '1 minute' and not starts_with(entry, 'payout:') as on_its_way
    from entries, figure
    where lines ? 'bank' and least(at, written) <= said
  )
  select day::text as day, balance as said,
         (select coalesce(sum(amount), 0) from moves) as book,
         (select coalesce(sum(amount), 0) from moves where not on_its_way or amount < 0) as least,
         (select coalesce(sum(amount), 0) from moves where not on_its_way or amount > 0) as most
  from figure`
