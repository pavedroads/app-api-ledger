// Plays the cluster and the other apps: it signs a pass for each app that calls, as the cluster does.
import { generateKeyPairSync, sign } from 'node:crypto'

const cluster = generateKeyPairSync('rsa', { modulusLength: 2048 })
export const CALLER_KEYS = JSON.stringify({ keys: [{ ...cluster.publicKey.export({ format: 'jwk' }), kid: 'test' }] })

function passOf(app: string): string {
  const cell = { namespace: `dp-pavedroads-${app}-development-0a1b2c3d`, serviceaccount: { name: `${app}.api` } }
  const says = { aud: ['ledger'], exp: Date.now() / 1000 + 600, 'kubernetes.io': cell }
  const text = [{ alg: 'RS256', kid: 'test' }, says].map(part => Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')
  return `Bearer ${text}.${sign('RSA-SHA256', Buffer.from(text), cluster.privateKey).toString('base64url')}`
}

/** const ledger = callersOf(address); await ledger('payments', 'POST /entries', entry, key) */
export const callersOf = (address: string) => async (app: string, what: string, body?: unknown, key?: string) => {
  const [method, path] = what.split(' ')
  const headers = { authorization: passOf(app), 'content-type': 'application/json', ...(key && { 'idempotency-key': key }) }
  const answer = await fetch(address + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: answer.status, body: await answer.json() as any }
}
