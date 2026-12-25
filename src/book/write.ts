// Adds an entry to the book. This is the only way into it, and there is no way to change or delete one:
// the account of this program may not do it either (tables/0001-the-book.sql).
import type { Query } from '../platform/database.ts'
import type { Entry } from './entry.ts'
import { no } from './no.ts'

/** True when the entry is new, false when exactly this one is in the book already. Twenty callers at once write it once. */
export async function write(query: Query, { entry, at, lines }: Entry): Promise<boolean> {
  const row = [entry, at, JSON.stringify(Object.fromEntries(lines.map(({ account, amount }) => [account, amount])))]
  const [added] = await query('insert into entries (entry, at, lines) values ($1, $2, $3) on conflict do nothing returning entry', row)
  if (added) return true
  const [same] = await query('select entry from entries where entry = $1 and at = $2 and lines = $3', row)
  if (same) return false
  throw no(409, `The book has another entry called ${entry}, and an entry never changes. To correct one, write a second entry that turns its lines round.`)
}
