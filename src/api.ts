// The component `api`. Payments, refunds and payouts write into the book here, and payouts asks what we owe.
import { balanceOf, balances } from './book/balances.ts'
import { figureIn, keep } from './book/bank-figure.ts'
import { entryIn } from './book/entry.ts'
import { write } from './book/write.ts'
import { answerOnce } from './platform/keys.ts'
import { serve, type Call } from './platform/serve.ts'

export const start = () => serve({
  'POST /entries': { action: 'write', answer: addEntry },
  'GET /balances': { action: 'read', answer: async () => ({ body: { balances: await balances() } }) },
  'GET /balances/:business': { action: 'read', answer: async ({ path }) => ({ body: await balanceOf(path.business) }) },
  'POST /bank-figures': { action: 'write', answer: addBankFigure }
})

async function addEntry(call: Call) {
  const entry = entryIn(call.body)
  return answerOnce(call, async query => ({ status: await write(query, entry) ? 201 : 200, body: { entry: entry.entry } }))
}

async function addBankFigure(call: Call) {
  const figure = figureIn(call.body)
  return answerOnce(call, async query => {
    await keep(query, figure)
    return { status: 201, body: figure }
  })
}
