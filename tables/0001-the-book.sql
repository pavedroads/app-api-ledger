-- The book, in double entry. One row is one whole entry, so an entry is there or it is not: there is no half of a row.
-- Its lines are pence by account: {"bank": 1250, "biz_…": -1230, "fees": -20}
create function total(lines jsonb) returns numeric immutable language sql
  return (select sum(amount::bigint) from jsonb_each_text(lines) as line (account, amount));

create table entries (
  entry   text primary key,                         -- payment:pay_…, refund:ref_…, payout:out_…
  at      timestamptz not null,                     -- when it happened
  written timestamptz not null default now(),       -- when it came into the book
  lines   jsonb not null check (lines <> '{}' and total(lines) = 0)
);
create index entries_by_account on entries using gin (lines);

-- What the bank says lies there. It may speak twice about one day. Its last word counts.
create table bank_figures (
  said    timestamptz primary key default now(),
  day     date not null,
  balance bigint not null
);

-- What is written stays. The program runs as the owner of these tables, so the owner gives its right to change them away.
revoke update, delete, truncate on entries, bank_figures from current_user;
