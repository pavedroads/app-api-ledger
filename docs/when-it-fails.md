# When ledger fails at 3 am

Nobody expects you to mend the code at night. Bring back what worked, then write down what you saw.

**What waits for ledger, and what does not.** Customers can pay while ledger is down. Payments and refunds keep each entry and send it again until it is in the book, so nothing gets lost. Only the payouts at 02:30 need it: `payout-file` waits a little and then fails, and nobody is paid twice when somebody starts it again.

1. **Was there a release today?** `pave app status ledger` says so. Then go back, that takes less than five minutes. The book stays as it is:

   ```sh
   pave release rollback ledger --reason "what you saw"
   ```
2. **No release?** Look at the last lines: `pave app logs ledger`.

   | You read | It means | Do this |
   |---|---|---|
   | `a call failed`, with `at` | A mistake in our code, or the database was gone for a moment. `at` names the file and the line | Go back if it is new. A few calls at one moment are harmless, they come again |
   | `waits for the database`, again and again | The database does not answer | `pave app status ledger` shows it. Platform is on call for it |
   | `failed`, right after a start | The program can't start. `at` says where. A step in `tables/` that does not work stops it too, and the old version goes on | Go back |
   | `did not end well` | Something took too long when the program stopped. The platform starts the next one | Nothing, if the next one runs |
   | `call` with `status` 409 or 422 | Another app sends entries that we refuse. Nothing wrong gets into the book | Tell the team of `caller` in the morning |
   | Nothing at all | It may not be this app | `pave app list` shows what else is down |
3. **It goes on hurting somebody?** `pave app pause ledger` stops it and keeps its data. One person is enough for that.

## When daily-check fails at six

It printed one sentence: `pave app logs ledger --component daily-check --since 1d`. No money moves before the next payouts at 02:30, so you have the day. If you can't explain the sentence by the evening, stop the payouts: `pave app pause payouts/payout-file --reason "The book and the bank differ"`

| You read | Where to look first |
|---|---|
| `The bank has £12.50 less than our book` | A refund whose entry is missing here. Does `sender` of refunds run, and does no message wait there? If all is well there, money left the bank past our book: ask the bank for its list of that day |
| `The bank has £12.50 more than our book` | A payment whose entry is missing here. Does `recorder` of payments run, and does no message wait there? It can also be a refund that never reached the customer |
| An amount that no payment and no refund has | Somebody paid in the very moment when the bank spoke, and that is in the amount too. The bank speaks again after the next payout, and in a quiet minute the sentence names the loss alone |
| The same amount every day | Something happened outside the book. Ask the bank for its list of that day |
| `The entry … does not add up to nought` | Our program can't write such an entry, and nobody can change one through it. So somebody was in the database. Change nothing, stop the payouts, and call Security |
| The day in the sentence is an old one | The bank told us nothing since. It says something after each payout, so look why `payout-file` did not get to its end: `pave app logs payouts --component payout-file --since 1d` |
| Any of these in staging, and your release waits for it | The numbers there have to match too. Look for a message of payments or refunds that was put aside, and send it again |
| No sentence, only `failed` | The job could not read the book. See step 2 above, then start it again: `pave app start ledger/daily-check --reason "It could not read the book"` |

In the morning the team reads what you wrote, and adds a line to these tables.
