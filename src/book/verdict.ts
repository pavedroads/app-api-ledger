// Says in one sentence whether the book is right. Somebody reads it at six in the morning, so it names the figure and how much it is off by.
import type { Found } from './look.ts'
import { pounds } from './pounds.ts'

export type Verdict = { right: boolean; sentence: string }

export function verdict({ wrong, bank }: Found): Verdict {
  if (wrong?.count === 1) return off(`The entry ${wrong.entry} does not add up to nought, it is off by ${size(wrong.off)}.`)
  if (wrong) return off(`${wrong.count} entries do not add up to nought, they are off by ${size(wrong.together)} together, and the oldest is ${wrong.entry}.`)
  if (!bank) return fine('the bank has not told us a figure yet.')

  const { said, book, least, most } = bank, day = dayAndMonth(bank.day), gap = size(said - book)
  if (said === book) return fine(`the bank has exactly what our book says: ${pounds(book)} on ${day}.`)
  if (said >= least && said <= most) return fine(`the ${gap} between the bank and our book on ${day} was just on its way.`)
  const less = said < book ? 'less' : 'more'
  return off(`The bank has ${gap} ${less} than our book: on ${day} it said ${pounds(said)}, and our account bank held ${pounds(book)}.`)
}

const off = (sentence: string): Verdict => ({ right: false, sentence })
const fine = (rest: string): Verdict => ({ right: true, sentence: `Every entry adds up to nought, and ${rest}` })
const size = (pence: number) => pounds(Math.abs(pence))
const dayAndMonth = (day: string) => Temporal.PlainDate.from(day).toLocaleString('en-GB', { day: 'numeric', month: 'long' })
