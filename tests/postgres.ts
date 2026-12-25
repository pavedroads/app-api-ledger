// A real PostgreSQL in a container: the image of our clusters, with the same roles. `app` owns every table, and each component has a login
// that belongs to `app`. The small database of tests/database.ts lets everybody do everything, so it can't show what a login may not do.
import { execFile } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer, type AddressInfo } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import { promisify } from 'node:util'

const IMAGE = 'ghcr.io/pavedroads/images/postgres-18@sha256:ab3f69f6704b134a409636e74c0f7f6c6550826511687d9ae720ff0488612da0'

// It starts again whenever it falls over, and ends by itself after five minutes, also when nobody is left to stop it.
const PROGRAM = `
export PGDATA=/var/lib/postgresql/book
initdb --username=postgres --auth=trust --encoding=UTF8 --locale=C --no-instructions --no-sync
echo 'host all all all scram-sha-256' >> $PGDATA/pg_hba.conf
while :; do postgres -c listen_addresses='*' -c max_connections=60; sleep 0.2; done`

const run = promisify(execFile)
const docker = async (...words: string[]) => (await run('docker', words)).stdout.trim()

export async function startPostgres(t: { after: (work: () => Promise<void>) => void }) {
  const name = `ledger-test-${randomBytes(4).toString('hex')}`, password = randomBytes(12).toString('hex'), port = await freePort()
  await docker('run', '--detach', '--rm', '--name', name, '--memory', '512m', '--publish', `127.0.0.1:${port}:5432`,
    '--entrypoint', 'timeout', IMAGE, '300', 'bash', '-c', PROGRAM)
  t.after(async () => { await docker('rm', '--force', '--volumes', name) })

  const ask = (sql: string) => docker('exec', name, 'psql', '--username', 'postgres', '--quiet', '--no-align', '--tuples-only', '--command', sql)
  async function answers() {
    for (let tries = 0; tries < 300; tries++) {
      if (await ask('select 1').catch(() => '')) return
      await wait(100)
    }
    throw new Error(`PostgreSQL does not answer. Look why: docker logs ${name}`)
  }
  await answers()
  await ask('create role app')
  await ask('create database app owner app')
  for (const component of ['api', 'daily-check']) await ask(`create role "ledger-${component}" login password '${password}' connection limit 20 in role app`)

  return {
    /** What the platform gives to a component as DB_URL. */
    urlOf: (component: string) => `postgresql://ledger-${component}:${password}@127.0.0.1:${port}/app?options=-c%20role%3Dapp`,
    /** The database falls over in the middle of its work, and comes back. */
    async fallOver() {
      await docker('exec', name, 'bash', '-c', 'kill -KILL $(head -1 /var/lib/postgresql/book/postmaster.pid)')
      await answers()
    }
  }
}

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  await new Promise(closed => server.close(closed))
  return port
}
