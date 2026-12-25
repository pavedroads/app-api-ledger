import { app } from '../platform/app.ts'
import { Refused } from '../platform/callers.ts'

/** A no to something that wanted into the book. */
export const no = (status: 409 | 422, why: string) => new Refused(status, `Nothing was written. ${why}`, `https://github.com/pavedroads/${app.name}#when-it-says-no`)
