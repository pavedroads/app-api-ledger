// The component `daily-check`. It reads the whole book, says in one sentence whether it is right, and fails when it is not. It changes nothing.
import { look } from './book/look.ts'
import { verdict } from './book/verdict.ts'
import { run } from './platform/job.ts'
import { print } from './platform/lines.ts'
import { stop } from './platform/stop.ts'

export const start = () => run(async () => {
  const found = await look()
  const { right, sentence } = verdict(found)
  print(sentence, { level: right ? 'info' : 'error', count: found.entries })
  if (!right) await stop(1)
})
