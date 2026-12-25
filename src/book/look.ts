// Reads the whole book for the daily check, and the last word of the bank beside it.
import { query } from '../platform/database.ts'

export type Found = {
  entries: number
  /** Those that do not add up to nought: how many, by how much together, and the oldest one. Without any, the whole book adds up too. */
  wrong?: { count: number; together: number; entry: string; off: number }
  /** What the bank said last, what our account `bank` held at that moment, and each amount that was on its way then. */
  bank?: { day: string; said: number; book: number; onItsWay: number[] }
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
    bank: bank && { day: bank.day, said: Number(bank.said), book: Number(bank.book), onItsWay: bank.on_its_way }
  }
}

// The bank spoke at one moment, and payments go on after it. An entry is written only when the bank has moved the money, so what stood
// in the book at that moment has to be there, to the penny. What happened before that moment and was written after it was on its way:
// the bank may know it already or not. The same goes for a refund that the bank could not bring to the customer, until its second entry comes.
const BANK = `
  with figure as (select * from bank_figures order by said desc limit 1),
  moves as (
    select (lines ->> 'bank')::bigint as amount, written <= said as is_there,
           at <= said or exists (select from entries first where first.entry = replace(entries.entry, 'refund-failed:', 'refund:') and first.written <= said) as had_begun
    from entries, figure
    where lines ? 'bank'
  )
  select day::text as day, balance as said,
         (select coalesce(sum(amount), 0) from moves where is_there) as book,
         (select coalesce(json_agg(amount), '[]') from moves where had_begun and not is_there) as on_its_way
  from figure`
