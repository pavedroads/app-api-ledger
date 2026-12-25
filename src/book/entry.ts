// What an entry is. Nobody can change one that is in the book, so we look at every part of it before.
import { no } from './no.ts'
import { pounds } from './pounds.ts'
import { isMoment } from './time.ts'

/** Pence on one account. `bank` goes up when money comes in. A business goes down when we owe it more, and so do our fees. */
export type Line = { account: string; amount: number }
export type Entry = { entry: string; at: string; lines: Line[] }

const NAME = /^[a-z]+(-[a-z]+)*:[a-z]+_[a-z0-9]{16}$/          // payment:pay_…, refund-failed:ref_…
const ACCOUNT = /^(bank|fees|biz_[a-z0-9]{16})$/

/** The entry that somebody sent, or a no that says what is wrong with it. */
export function entryIn(body: any): Entry {
  const { entry, at, lines } = body ?? {}
  if (!fits(NAME, entry)) throw no(422, 'Give the entry the name of what happened, such as payment:pay_ and 16 small letters or digits.')
  if (!isMoment(at)) throw no(422, 'Say in "at" when it happened, in UTC, such as 2026-12-25T03:10:00Z.')
  if (!Array.isArray(lines) || lines.length < 2) throw no(422, 'An entry has at least two "lines", each with an account and an amount.')
  lines.forEach((line, n) => {
    if (!fits(ACCOUNT, line?.account)) throw no(422, `Line ${n + 1} has no account that we know. Take bank, fees or a business, biz_ and 16 small letters or digits.`)
    if (!Number.isSafeInteger(line.amount)) throw no(422, `Line ${n + 1} needs its amount in whole pence, such as 1250 or -1250.`)
  })
  const twice = lines.find(({ account }, n) => lines.findIndex(line => line.account === account) < n)
  if (twice) throw no(422, `Two lines name the account ${twice.account}. Make one line of them.`)
  const off = lines.reduce((sum, { amount }) => sum + amount, 0)
  if (off !== 0) throw no(422, `The lines have to add up to nought, and they are off by ${pounds(off)}.`)
  return { entry, at, lines: lines.map(({ account, amount }) => ({ account, amount })) }
}

const fits = (form: RegExp, value: unknown) => typeof value === 'string' && form.test(value)
