const MOMENT = /^20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/
const DAY = /^20\d\d-\d\d-\d\d$/

/** A moment in UTC, such as 2026-12-25T03:10:00Z. */
export const isMoment = (text: unknown) => typeof text === 'string' && MOMENT.test(text) && exists(() => Temporal.Instant.from(text))

/** A day, such as 2026-12-28. */
export const isDay = (text: unknown) => typeof text === 'string' && DAY.test(text) && exists(() => Temporal.PlainDate.from(text))

/** The 30th of February has the right form, and there is no such day. */
function exists(read: () => unknown): boolean {
  try {
    read()
    return true
  } catch {
    return false
  }
}
