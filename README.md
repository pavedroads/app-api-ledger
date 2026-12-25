# ledger

Knows whose money is whose.

This is the book of Paved Roads, an invented payments company, in double entry. When a customer pays £12.50 at a café, the money lies at the bank, we owe the café most of it, and a small fee is ours. The book has one entry for that, and its lines add up to nought:

| Entry `payment:pay_…` | Pence | It means |
|---|---|---|
| `bank` | 1250 | so much more lies at the bank for our customers |
| `biz_…` | -1228 | so much more we owe this business |
| `fees` | -22 | so much more is ours |

It belongs to the team Settlement. People never call it, only three of our apps do.

## What it promises

- An entry is in the book **once or not at all, never half**. Twenty callers at once and a crash in the middle change nothing about that.
- An entry is **never changed and never deleted**. The program may not do it even by mistake, because its account in the database has no right to.
- Each workday at six, `daily-check` reads the whole book, compares it with the bank, and says **in one sentence** whether all is well:

  > Every entry adds up to nought, and the bank has exactly what our book says: £1,250.00 on 28 December.

  > The bank has £12.50 less than our book: on 28 December it said £1,237.50, and our account bank held £1,250.00.

  After the second one it fails, and somebody of Settlement looks. While very many customers pay in the same second, a small loss can hide behind what is on its way. In a quiet minute it shows.

Every promise stands in [openspec/](openspec/), and each has a test of the same name.

## Who calls it

| Call | Who | Answer |
|---|---|---|
| `POST /entries` | payments, refunds, payouts | 201 when it is new, 200 when exactly this entry is there already |
| `GET /balances` | payouts | every business that we owe something |
| `GET /balances/{business}` | payouts | one business. Less than nought means that it owes us |
| `POST /bank-figures` | payouts alone, with `bank` behind its name in `app.yaml` | what the bank says lies there, after the payouts of a day, and `at`: when it said so |

An entry looks like this. Each `POST` has an `Idempotency-Key`, so a caller that heard nothing can ask again.

```json
{"entry": "payment:pay_abcdefgh12345678", "at": "2026-12-25T03:10:00Z",
 "lines": [{"account": "bank", "amount": 1250}, {"account": "biz_cornercafe000001", "amount": -1228}, {"account": "fees", "amount": -22}]}
```

## When it says no

| Number | What happened | What to do |
|---|---|---|
| 400 | There was no `Idempotency-Key`, or no JSON | Send both |
| 401, 403 | We don't know you, or your app may not do this | The answer asks for your pass, or names the line in [app.yaml](app.yaml) that would open it. Settlement decides |
| 409 | The book has another entry of this name, or you used this key for something else | Nothing was written, and asking again does not help. To correct an entry, write a second one that turns its lines round |
| 422 | The entry has a mistake, such as lines that do not add up | Nothing was written. The answer says which part is wrong |

Any other number: ask again with the same key. An entry is never there twice.

## Try it

You need Node 26 and Docker. The last command also needs [`pave`](https://github.com/pavedroads/platform-pave/blob/main/docs/install.md).

```sh
npm ci
npm test
pave app run
```

The last command starts the book on your laptop, with a few invented entries in it, and prints a ready call for each of the three apps. To see the sentence of the morning: `pave app run --component daily-check`.

## Where things are

| Folder | What is in it |
|---|---|
| [src/book/](src/book/) | What an entry is, how it gets into the book, what we owe, and the sentence of the morning |
| [src/api.ts](src/api.ts), [src/daily-check.ts](src/daily-check.ts) | The two components. The first answers calls, the second runs each workday at six |
| [src/platform/](src/platform/) | How a program of ours speaks with the platform. It is the same in every app |
| [tables/](tables/) | The steps that make the tables. The rights on the book stand here too |
| [tests/](tests/) | One test for each promise. Two of them start a real PostgreSQL |

A merge into `main` runs in development by itself, and then in staging. Production needs a yes from an approver of Settlement: `pave release promote ledger`.

How to run it: [docs/run.md](docs/run.md). When it fails: [docs/when-it-fails.md](docs/when-it-fails.md).
