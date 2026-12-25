# daily-check Specification

## Purpose

Each workday at six this job reads the whole book, compares it with the bank, and says in one sentence whether everything is right.

## Requirements

### Requirement: One sentence that a tired person understands

The job SHALL print one sentence. It SHALL end well when everything adds up, and fail when it does not. Then the sentence names the figure and how much it is off by.

#### Scenario: Everything is right

- **WHEN** every entry adds up to nought, and the bank says what our account `bank` says
- **THEN** the job ends well and names the figure and its day

#### Scenario: Money is missing at the bank

- **WHEN** our book says £1,250.00, and the bank said £1,237.50
- **THEN** the job fails and says that the bank has £12.50 less than our book

#### Scenario: An entry does not add up

- **WHEN** somebody got past every wall, and an entry in the book is off by twenty pence
- **THEN** the job fails and names the entry and the twenty pence

#### Scenario: The bank has not spoken yet

- **WHEN** there is no figure from the bank
- **THEN** the job says so and ends well

### Requirement: Payments never stop

Customers pay at night too. So the job SHALL compare the figure of the bank with our account as it was when the bank spoke. Payments and refunds of the minute before may still have been on their way. They are no mistake, and the sentence names what they come to. A payout is never on its way, because the bank speaks after it took the payouts.

#### Scenario: Customers pay between the payout and the check

- **WHEN** the bank gives its figure at 02:31, a customer pays at four, and the job runs at six
- **THEN** the job ends well

#### Scenario: A refund was on its way

- **WHEN** the bank gives its figure while a refund of £4.00 is five seconds old
- **THEN** the job ends well and says that £4.00 was on its way
- **AND** with one penny more it fails

#### Scenario: The bank forgot a payout

- **WHEN** the figure of the bank still holds the £25.00 that we paid out just before
- **THEN** the job fails and says that the bank has £25.00 more than our book

### Requirement: Looking changes nothing

The job SHALL only read, so anybody can start it at any time.

#### Scenario: Started twice

- **WHEN** the job runs a second time
- **THEN** it says the same, and the book is as it was
