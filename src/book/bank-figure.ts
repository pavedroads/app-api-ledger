// What the bank says lies there for our customers. It stands beside the book, and the daily check compares the two.
import type { Query } from '../platform/database.ts'
import { no } from './no.ts'
import { isDay } from './time.ts'

export type BankFigure = { day: string; balance: number }

export function figureIn(body: any): BankFigure {
  const { day, balance } = body ?? {}
  if (!isDay(day)) throw no(422, 'Say in "day" which day it is about, such as 2026-12-28.')
  if (!Number.isSafeInteger(balance)) throw no(422, 'Say in "balance" what lies at the bank, in whole pence, such as 1250.')
  return { day, balance }
}

export async function keep(query: Query, { day, balance }: BankFigure): Promise<void> {
  await query('insert into bank_figures (day, balance) values ($1, $2)', [day, balance])
}
