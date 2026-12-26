# G1-LAB-02 · simulated lifecycle

SIMULATION ONLY. No signatures, submissions or human approvals.

Ganache 31337, Shanghai. All monetary values in pence. 11 independent eth_call scenarios, 33 successful steps and 55 expected rejections. 24 repeated setup steps excluded. Counts describe steps, not independent tests.

Each step checks 58 counters. A refusal must match its exact reason and leave all observed counters unchanged. See [raw calls and snapshots](results.json).

## Main path

| Step | Action | A Base | A Reward | B Reward | A locked | B locked | Minted | Live | Unused | Issuable now | Escrow | Paid |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Main-01 | Register synthetic backing | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 75 | 75 | 30000 | 0 |
| Main-02 | Simulate Alice allocation | 12 | 8 | 0 | 0 | 0 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-03 | List five Rewards at 550p each | 12 | 8 | 0 | 5 | 0 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-04 | Exchange five Rewards for 2750p | 12 | 3 | 5 | 0 | 0 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-05 | Confirm five hours at A | 12 | 3 | 5 | 0 | 5 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-06 | Free cancellation and unlock | 12 | 3 | 5 | 0 | 0 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-07 | Rebook before booking closes | 12 | 3 | 5 | 0 | 5 | 20 | 20 | 55 | 55 | 30000 | 0 |
| Main-08 | Verify after booking close and burn | 12 | 3 | 0 | 0 | 0 | 20 | 15 | 55 | 0 | 28000 | 2000 |

A and B denote Alice and Bob in this table. The last delivery occurs after bookings close. Unused headroom cannot then be issued.

## Reconciliation

| Measure | Expected | Observed |
| --- | --- | --- |
| Issued | 20 | 20 |
| Burned | 5 | 5 |
| Outstanding | 15 | 15 |
| Unused cumulative headroom | 55 | 55 |
| Issuable after booking cutoff | 0 | 0 |
| G1 capacity including 25 reserve | 100 | 100 |
| Alice cash gain (p) | 2750 | 2750 |
| Bob cash spent (p) | 2750 | 2750 |
| Public budget (p) | 40000 | 40000 |
| Escrow balance (p) | 28000 | 28000 |
| A paid (p) | 2000 | 2000 |
| Bonds held (p) | 20000 | 20000 |
| A pending only (p) | 1000 | 1000 |
| Maximum on outstanding units (p) | 9000 | 9000 |

## EVM checks

| ID | Action | Expected | Observed | Result |
| --- | --- | --- | --- | --- |
| Main-01 | Register synthetic backing | OK | OK | PASS |
| Main-02 | Simulate Alice allocation | OK | OK | PASS |
| Main-03 | List five Rewards at 550p each | OK | OK | PASS |
| Main-04 | Exchange five Rewards for 2750p | OK | OK | PASS |
| Main-05 | Confirm five hours at A | OK | OK | PASS |
| Main-06 | Free cancellation and unlock | OK | OK | PASS |
| Main-07 | Rebook before booking closes | OK | OK | PASS |
| Main-08 | Verify after booking close and burn | OK | OK | PASS |
| Authority-02 | Changed split under original mock intent | mock intent | mock intent | PASS |
| Authority-03 | Mock intent for another chain | mock intent | mock intent | PASS |
| Authority-04 | Mock intent for another contract | mock intent | mock intent | PASS |
| Authority-05 | Verifier attempts issue | issuer | issuer | PASS |
| Authority-06 | Wrong allocation despite matching sum | award split | award split | PASS |
| Authority-07 | Stale proof version | evidence | evidence | PASS |
| Authority-08 | Wrong proof digest | evidence | evidence | PASS |
| Authority-09 | Empty request ID | duplicate | duplicate | PASS |
| Authority-10 | Do not reset batch backing | attestation | attestation | PASS |
| Authority-11 | Issuance at deadline | expired or paused | expired or paused | PASS |
| Transfer-03 | List Base | reward only | reward only | PASS |
| Transfer-04 | Ineligible seller | ineligible | ineligible | PASS |
| Transfer-05 | Zero price | terms | terms | PASS |
| Transfer-06 | List above balance | unavailable | unavailable | PASS |
| Transfer-07 | Direct Reward transfer | market only | market only | PASS |
| Transfer-08 | Direct mixed batch | market only | market only | PASS |
| Transfer-09 | Direct Base transfer | market only | market only | PASS |
| Transfer-10 | List five Rewards at 550p each | OK | OK | PASS |
| Transfer-11 | Re-list locked units | unavailable | unavailable | PASS |
| Transfer-12 | Book sale-locked units | unavailable | unavailable | PASS |
| Atomicity-04 | Unregistered buyer | ineligible | ineligible | PASS |
| Atomicity-05 | Self-dealing | ineligible | ineligible | PASS |
| Atomicity-06 | Eligible buyer lacks funds | cash | cash | PASS |
| Atomicity-07 | One penny short | price | price | PASS |
| Atomicity-08 | One penny over | price | price | PASS |
| Atomicity-09 | Receiver refuses after cash debit | receiver refuses | receiver refuses | PASS |
| Atomicity-10 | Exchange five Rewards for 2750p | OK | OK | PASS |
| Atomicity-11 | Settle same lot twice | lot closed | lot closed | PASS |
| Expiry-04 | Buyer cannot withdraw live quote | seller | seller | PASS |
| Expiry-05 | Buy at trading cutoff | trade closed | trade closed | PASS |
| Expiry-06 | Expire unsold lot and free units | OK | OK | PASS |
| Expiry-07 | List after trading closes | trade closed | trade closed | PASS |
| Expiry-08 | Use released quantity for booking | OK | OK | PASS |
| Expiry-09 | Cancel at exact cutoff | cancel closed | cancel closed | PASS |
| Expiry-10 | New booking at cutoff | booking closed | booking closed | PASS |
| Expiry-11 | Late delivery at cutoff | delivery closed | delivery closed | PASS |
| Reservation-06 | Book twice | unavailable | unavailable | PASS |
| Reservation-07 | Sell reserved units | unavailable | unavailable | PASS |
| Reservation-08 | Cancel another holder booking | holder | holder | PASS |
| Reservation-09 | Zero-hour booking | booking terms | booking terms | PASS |
| Reservation-10 | Unknown centre | booking terms | booking terms | PASS |
| Reservation-11 | Free cancellation and unlock | OK | OK | PASS |
| Reservation-12 | Cancel twice | inactive | inactive | PASS |
| Reservation-13 | Deliver cancelled order | inactive | inactive | PASS |
| Reservation-14 | Rebook before booking closes | OK | OK | PASS |
| Reservation-15 | Verify after booking close and burn | OK | OK | PASS |
| Delivery-06 | Holder self-certifies | verifier | verifier | PASS |
| Delivery-07 | Wrong centre | delivery mismatch | delivery mismatch | PASS |
| Delivery-08 | Wrong hours | delivery mismatch | delivery mismatch | PASS |
| Delivery-09 | No meter reference | meter | meter | PASS |
| Delivery-10 | Five hours have not elapsed | too early | too early | PASS |
| Delivery-11 | Deliver original booking | OK | OK | PASS |
| Delivery-12 | Burn twice | inactive | inactive | PASS |
| Delivery-13 | Reserve second service | OK | OK | PASS |
| Delivery-14 | Reuse meter for different booking | meter | meter | PASS |
| Supply-03 | Allocate Chen | OK | OK | PASS |
| Supply-04 | Allocate David | OK | OK | PASS |
| Supply-05 | Reserve Base for research | OK | OK | PASS |
| Supply-06 | Deliver Base without restoring allowance | OK | OK | PASS |
| Supply-07 | Reissue burned capacity under new ID | duplicate | duplicate | PASS |
| Supply-08 | Replay original issue | duplicate | duplicate | PASS |
| Supply-09 | Reserve 17 additional hours at A | OK | OK | PASS |
| Supply-10 | Exceed A capacity including past delivery | centre full | centre full | PASS |
| Backing-01 | Issuer cannot certify | verifier | verifier | PASS |
| Backing-02 | Low escrow supports only 45 | OK | OK | PASS |
| Backing-03 | Simulate Alice allocation | OK | OK | PASS |
| Backing-04 | Reserve Base for research | OK | OK | PASS |
| Backing-05 | Deliver Base without restoring allowance | OK | OK | PASS |
| Backing-06 | 46 cumulative exceeds 45 even with 5 burned | capacity | capacity | PASS |
| Bond-01 | A bond covers only 19 whole hours | OK | OK | PASS |
| Bond-02 | Simulate Alice allocation | OK | OK | PASS |
| Bond-03 | Allocate Chen | OK | OK | PASS |
| Bond-04 | Refuse awards above bond-backed cap | capacity | capacity | PASS |
| Pause-04 | Verifier cannot pause | issuer | issuer | PASS |
| Pause-05 | NCT pauses | OK | OK | PASS |
| Pause-06 | Buy while paused | trade closed | trade closed | PASS |
| Pause-07 | Book while paused | booking closed | booking closed | PASS |
| Pause-08 | Withdraw own lot during pause | OK | OK | PASS |
| Pause-09 | Resume | OK | OK | PASS |
| Pause-10 | Use unlocked balance | OK | OK | PASS |

## Separate default model

Off-chain arithmetic only. Hypothetical prior reservation of the three remaining Rewards at B. No further burn or payout.

| Check | Expected | Observed |
| --- | --- | --- |
| Replacement and capped compensation | {"short":1,"providerPay":800,"compensation":600,"fromEscrow":400,"fromBond":200,"escrow":26800,"bonds":{"A":5000,"B":4800,"C":5000,"D":5000},"totalBonds":19800,"restrictedToResearch":false} | {"short":1,"providerPay":800,"compensation":600,"fromEscrow":400,"fromBond":200,"escrow":26800,"bonds":{"A":5000,"B":4800,"C":5000,"D":5000},"totalBonds":19800,"restrictedToResearch":false} |
| 350p remedy, no bond draw | [350,0] | [350,0] |
| Base restricted to research | true | true |
| Full replacement | [1200,0] | [1200,0] |
| No cross-centre bond draw | "segregated margin" | "segregated margin" |
| No over-claim | "claim size" | "claim size" |
| No unfunded remedy | "escrow" | "escrow" |
| Replacement unavailable | "replacement capacity" | "replacement capacity" |

## Persistence

Identical genesis block and state root before and after. No transactions, deployed contracts or receipts persisted.
