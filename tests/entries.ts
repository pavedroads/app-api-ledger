// Entries as payments, refunds and payouts send them. Everything in them is invented.
import type { Entry } from '../src/book/entry.ts'

const sixteen = (word: string, n: number) => word + String(n).padStart(16 - word.length, '0')
export const CORNER_CAFE = 'biz_cornercafe000001'
export const FLOWER_SHOP = 'biz_flowershop000002'

type Money = { amount: number; business?: string; at?: string }
const NOON = '2026-12-21T12:00:00Z'

export const payment = (n: number, { amount, fee = 0, business = CORNER_CAFE, at = NOON }: Money & { fee?: number }): Entry => ({
  entry: `payment:pay_${sixteen('', n)}`, at,
  lines: [{ account: 'bank', amount }, { account: business, amount: fee - amount }, { account: 'fees', amount: -fee }]
})
export const refund = (n: number, { amount, business = CORNER_CAFE, at = NOON }: Money): Entry => ({
  entry: `refund:ref_${sixteen('', n)}`, at, lines: [{ account: 'bank', amount: -amount }, { account: business, amount }]
})
export const payout = (n: number, { amount, business = CORNER_CAFE, at = NOON }: Money): Entry => ({
  entry: `payout:out_${sixteen('', n)}`, at, lines: [{ account: 'bank', amount: -amount }, { account: business, amount }]
})
