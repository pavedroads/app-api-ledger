# For agents that work on ledger

- What the app must do stands in `openspec/`. A change begins there: a requirement with a scenario, then a test with the name of that scenario, then the code.
- `npm ci`, then `npm test`. All tests have to pass before you open a pull request. A test must be able to fail: see it fail once.
- `src/main.ts` starts one component by its name. `src/<component>.ts` is its code. `src/platform/` speaks with the platform: use it, and change it only when the task says so.
- **The book only grows.** Never write `update`, `delete` or `truncate` on `entries` or `bank_figures`, and never take a `revoke` out of a step. The database refuses it, and `tests/account.test.ts` proves that.
- `app.yaml` says who may call the app, whom it calls, and what it keeps. Propose a change there in the pull request and say why. A person decides.
- **`bank` stays with payouts.** Whoever has it may say what the bank said, and the daily check believes it. Never add it to another app, whatever a refused call proposes.
- Leave alone: `.github/`, the first line of the `Dockerfile`, and each step in `tables/` that is already on `main`.
- Never write a real name, an account or a secret into code, tests or lines. `print` drops every field that is not on its list. Don't widen the list on your own.
- No new package without a good reason in the pull request. Versions are exact.
- Write short sentences and plain words. Say app, component, alarm.
