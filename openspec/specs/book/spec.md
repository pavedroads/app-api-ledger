# book Specification

## Purpose

The book says whose money is whose: what lies at the bank for our customers, what we owe each business, and what is ours. Payments, refunds and payouts write into it. Payouts reads it.

## Requirements

### Requirement: Once or not at all

An entry SHALL be in the book once or not at all, and never half, however many callers send it and whatever stops in the middle.

#### Scenario: The same payment twice

- **WHEN** payments sends the entry of a payment, gets no answer, and sends it again
- **THEN** the first answer is 201 and the second is 200, with the same words
- **AND** the business is owed the money once

#### Scenario: Twenty callers at once, and a restart in the middle

- **WHEN** twenty callers send the same sixty entries at once, and meanwhile one copy of the app is killed and the database falls over
- **THEN** each caller hears in the end that each entry is there
- **AND** the book holds each entry once, with all its lines

### Requirement: Nobody changes an entry

An entry SHALL stay as it was written. The account of the program in the database SHALL only read and add, so a mistake in our code can't change the book either.

#### Scenario: Another entry with the same name

- **WHEN** a caller sends another amount, business or time under a name that is in the book
- **THEN** the answer is 409, and the book stays as it was

#### Scenario: The program tries to change the book

- **WHEN** a component of ledger tries to change, delete or empty what is in the book
- **THEN** the database refuses, and the book stays as it was
- **AND** the component can still add and read

### Requirement: Only what adds up

The lines of an entry SHALL add up to nought, in whole pence. An entry that does not is refused before anything is written, and the answer says by how much it is off.

#### Scenario: Twenty pence are missing

- **WHEN** a payment brings £12.50 to the bank, and its lines give £12.30 to the business and forget the fee
- **THEN** the answer is 422 and says that the lines are off by £0.20
- **AND** nothing is written

### Requirement: One key for one piece of work

Each `POST` SHALL carry an `Idempotency-Key`. The same key with something else in the call is refused.

#### Scenario: One key for two entries

- **WHEN** payments sends a second payment with the key of the first
- **THEN** the answer is 409, and only the first payment is in the book

### Requirement: Each caller does what it may

Only the apps under `openTo` in `app.yaml` SHALL get in, and each SHALL do only what stands behind its name.

#### Scenario: Refunds wants to read

- **WHEN** refunds, which may only write, asks for a balance
- **THEN** the answer is 403 and names the line that would open it

### Requirement: What we owe each business

A balance SHALL be added up from the book at the moment somebody asks. The list holds only the businesses that we owe something.

#### Scenario: A day of the Corner Café

- **WHEN** the Corner Café (invented) takes two payments, gives one customer money back, and is paid out
- **THEN** we owe it both payments without our fee and without the refund, and nothing after the payout
- **AND** it is not on the list any more
- **AND** after one more refund its own balance says that it owes us

### Requirement: The last word of the bank

The ledger SHALL keep each figure that payouts brings from the bank. The last one counts, also when there are two for one day. The figure MAY bring the moment at which the bank said it (`at`). Without one, the moment at which we hear it counts.

#### Scenario: The figure of the bank comes a minute late

- **WHEN** the bank speaks at 02:31, a customer pays at 02:32, and the figure reaches us at 02:33
- **THEN** the figure counts for 02:31, and the payment is no mistake

#### Scenario: The bank speaks twice about one day

- **WHEN** payouts runs a second time on one day and brings another figure
- **THEN** both are kept, and the daily check takes the second one

#### Scenario: Payments speaks for the bank

- **WHEN** payments, which may write entries, brings a figure of the bank
- **THEN** the answer is 403, and the figure is not kept, so a mistake in another app can't make the daily check believe it
