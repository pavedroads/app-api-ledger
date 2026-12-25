# How to run ledger

## On your laptop

| Command | What it does |
|---|---|
| `npm ci` | Fetches the packages, exactly as they stand in `package-lock.json` |
| `npm test` | Checks the types and runs every test. It takes ten seconds, on a small machine forty. It needs Docker, because two tests start a real PostgreSQL |
| `npm run build` | Puts everything the image needs into `build/` |
| `pave app run` | Starts the book with a small database of its own and a few invented entries |
| `pave app run --component daily-check` | Runs the check of the morning once, on the same entries |
| `pave app check` | The same checks as on a pull request, and a plan of what would change |

## In our environments

A merge into `main` runs in development by itself, and then in staging. For production somebody asks, and an approver says yes: `pave release promote ledger`.

| What you want to know | Where |
|---|---|
| Does it run, and which version? | `pave app status ledger` |
| What does it print? | `pave app logs ledger` |
| What did the check say today? | `pave app logs ledger --component daily-check --since 1d` |
| Everything on one page | `pave app open ledger` |

Run the check by hand at any time. It only reads: `pave app start ledger/daily-check --reason "Is all well again?"`

## How it starts and stops

The platform starts the image with the name of a component, `api` or `daily-check`. The program makes the tables that are missing. `api` then answers `/health` and `/ready` and prints `ready`. When it has to stop, it takes nothing new, finishes what it began, and ends. If it falls over instead, no harm is done: what was not written whole is not there, and the caller asks again.

## How it grows

The book only ever gets longer, about 250 MB for a million entries. A balance is added up when somebody asks. We measured with a million entries, on one desktop computer with PostgreSQL in a container:

| What | How long |
|---|---|
| Write one entry, with twenty callers at once | half of them in 33 ms, 99 of 100 in 108 ms |
| `GET /balances/{business}` | 3 ms |
| `GET /balances`, for 2,000 businesses. Payouts asks it once a day | 0.2 s |
| `daily-check` | 8 s |

When `GET /balances` takes seconds, the next step is one entry a month that carries each balance forward. Nobody has built that yet.

## Changing a table

`tables/0001-the-book.sql` takes the right to change and delete away from the program's account. A new table for money needs the same line at its end:

```sql
revoke update, delete, truncate on <table> from current_user;
```

The account still owns the tables, because the program makes them. So a new step could give the right back, or drop a table. That is why somebody else reads every change here before it is merged.
