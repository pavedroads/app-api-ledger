// What the bank says lies there for our customers. It stands beside the book, and the daily check compares the two.
import type { Query } from '../platform/database.ts'
import { no } from './no.ts'
import { isDay, isMoment } from './time.ts'

/** `at` is when the bank said it. The figure can reach us minutes later, and customers pay meanwhile. */
export type BankFigure = { day: string; balance: number; at?: string }

export function figureIn(body: any): BankFigure {
  const { day, balance, at } = body ?? {}
  if (!isDay(day)) throw no(422, 'Say in "day" which day it is about, such as 2026-12-28.')
  if (!Number.isSafeInteger(balance)) throw no(422, 'Say in "balance" what lies at the bank, in whole pence, such as 1250.')
  if (at !== undefined && !isMoment(at)) throw no(422, 'Say in "at" when the bank said it, in UTC, such as 2026-12-25T03:10:00Z, or leave it out.')
  return { day, balance, at }
}

export async function keep(query: Query, { day, balance, at }: BankFigure): Promise<void> {
  // Two runs can ask the bank in the same moment. It said one thing then, so once is enough.
  await query('insert into bank_figures (day, balance, said) values ($1, $2, least($3::timestamptz, now())) on conflict do nothing', [day, balance, at])
}
