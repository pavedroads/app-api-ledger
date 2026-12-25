// What we owe, added up from the book each time somebody asks. It stands nowhere else, so nothing else can say something different.
import { Refused } from '../platform/callers.ts'
import { query } from '../platform/database.ts'

export type Balance = { business: string; owed: number; currency: 'GBP' }

/** Every business that we owe something. */
export async function balances(): Promise<Balance[]> {
  const rows = await query(`
    select account, -sum(amount::bigint) as owed
    from entries, jsonb_each_text(lines) as line (account, amount)
    where starts_with(account, 'biz_')
    group by account having sum(amount::bigint) < 0
    order by account`)
  return rows.map(({ account, owed }) => balance(account, owed))
}

/** One business. Nought when it is not in the book, and less than nought when it owes us. */
export async function balanceOf(business: string): Promise<Balance> {
  if (!/^biz_[a-z0-9]{16}$/.test(business)) throw new Refused(404, 'This is not the number of a business. It is biz_ and 16 small letters or digits.')
  const [{ owed }] = await query('select coalesce(-sum((lines ->> $1)::bigint), 0) as owed from entries where lines ? $1', [business])
  return balance(business, owed)
}

const balance = (business: string, owed: string): Balance => ({ business, owed: Number(owed), currency: 'GBP' })
