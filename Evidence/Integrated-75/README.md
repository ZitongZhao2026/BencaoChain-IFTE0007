# G1-I75 · From dated records to 75 hours of simulated delivery

One local Ethereum virtual machine, chain 31337, synthetic senders, accelerated time. No live network, keys, signatures, inference API or physical equipment. See the [public session](../Unified-Audit/README.md) for separate human approval. Never add supply across experiments.

## Read the run in order

1. [Mandate](AGENT.md), [inputs](inputs.json) and [actual command and response log](calls.jsonl). The supervised Codex session followed B-41 to B-42, checked C-42, inspected balances, interpreted the amended interval and selected all three exact calls. B-42 leaves only 23:00–00:00 UTC before opening. C-42 concerns another facility. These synthetic notices were written for this demonstration. The reviewer knew their design. This sequence demonstrates continuity, not blind prediction.
2. [Decision](decision.json), [proposals](proposals.json) and [before execution](before.json). The [GitHub record](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/commit/d9809c2f374deba8ed6b7a5a27c7f1cae7c3e572) fixed the input, program, decision and proposal digests while supply was zero. The decision binds the earlier tool log. The seal uses SHA-256 of the compact JSON representation of the manifest without the seal field. This supports sequencing but cannot authenticate a human or an independent clock.
3. [Permission checks](checks.json), [gate](IntegratedLab.sol) and [issuance](issuance.json). The runner encodes proposals and compares them with the gate. The reviewer selects call identifiers and amounts. The gate must receive the selected identifier from a separate simulated reviewer before a simulated operator can execute it in a later block. No missing, substituted or repeated approval changed the recorded state. Issued totals reached 20, 49 and 75. Simulated identities test role separation only. They never authorised historical transactions.
4. [Settlement](settlement.json) contains every event and each pre/post ledger. [Reconciliation](reconciliation.json) binds the final observation to the record. The machine replays recorded actions and checks the decisions, timestamps, exact calls, schedule and balances against the retained outputs. It does not ask another model to agree. The agent selects records and recommends action. Only the local harness supplies synthetic callers.
5. [Economics](economics.json) records the two probability dimensions, resale accounts and liability totals. The [calculation](economics.mjs) independently checks slot lengths, absence of overlap per centre and confirmation times.

## Service ledger

The [earlier approval fixture](../Plan-B/Allocation/BatchLab.sol) left only 1,000 seconds between booking and delivery deadlines. It admitted no whole-hour booking and remains historical approval evidence only. G1-I75 uses the same Lifecycle source as the signed public trial, checked by digest, with a new local approval gate. The gate rejects windows too short for a 25-hour centre. The issue evidence expires after 900 simulated seconds. Trading closes after one day, free cancellation after two, booking after four and delivery after six. The two-day service window starts at 00:00 UTC on 5 January 2027 in the synthetic clock. Actual session timestamps are separate.

| Centre | Consecutive bookings in hours from opening, end excluded | Provider credit |
|---|---|---|
| A | Alice Base 0–12, Bob Base 12–24, Carol Base 24–25 | £100 |
| B | Carol Base 0–11, Carol Reward 11–25 | £100 |
| C | Project D Reward 0–5, Alice Reward 5–8, Bob Reward 8–25 | £100 |
| D | Spare capacity of 25 hours | £0 |

Project D and Centre D are distinct. Project D cancelled booking 1 and booked again. Eight bookings, numbered 2–9, were fulfilled. The scheduler serialises work within each centre. The contract enforces capacity and earliest elapsed duration but cannot verify physical scheduling. The last confirmation occurred two seconds after hour 25. All 75 units were burned. No tokens, locks, unpaid usage escrow or issuance headroom remained. The £100 reservation charge and £300 supplier credits exhaust the procurement budget. Three £50 bond releases are pending. The reserve centre's £50 deposit is separate. No bank payment or release took place.

## Proposed governance and valuation

The funding agreement would have to permit resale. The institution controls the selling project's credit and restricts reuse to approved research. No individual may withdraw it. Review repeated sales for inflated applications, permit documented delays, exclude sales from future awards and reconcile residual credit under the award terms. The prototype moves balances and restricts counterparties. It cannot enforce a grant agreement or audit external spending. UKRI [RGC 2.4–2.5](https://www.ukri.org/publications/terms-and-conditions-for-research-grants/ukri-terms-and-conditions-of-fec-grants/) inform the accountability model and do not grant permission to trade.

Project D pays £27.50 from an independent £100 account. D retains £72.50 and Alice's project receives £27.50. The two accounts still total £100. For a common public owner the transfer produces no new income. It neither replenishes the £300 usage escrow nor raises the 75-hour cap. In the [separate five-hour trial](../Integration/results.json), £280 remained in escrow and 15 unbooked units expired economically. Before any refund or bond release the custodian would reconcile timely bookings, disputed jobs and remedies, then return eligible residuals under the grant. No refund was observed.

With full collection and an assumed £8 outside cost, the bid is p(t)[8d + 6(1−d)] − £0.20, where d is conditional delivery probability and p(t) is the chance of booking before expiry. The £5.50 threshold is 73.08% at d = 90%. Prices below are GBP per unit. These are sensitivity cases, not fitted probabilities. The [tariff comparison](../Plan-B/Valuation/results.json) remains conditional on service equivalence.

| Booking probability | Delivery 70% | Delivery 90% | Delivery 100% |
|---|---:|---:|---:|
| 60% | 4.24 | 4.48 | 4.60 |
| 75% | 5.35 | 5.65 | 5.80 |
| 90% | 6.46 | 6.82 | 7.00 |
| 100% | 7.20 | 7.60 | 7.80 |

The [four earlier cases](../Plan-B/Comparison/results.json) test a narrower question. Typed fields for site, priority, amendment scope and interval would let conventional rules resolve the rack and partial-closure cases. The agent's contribution was interpreting prose. Both methods referred the conflict and stopped the revoked proof.

## Replay

Use the [default reproduction command](../../Reproduction/README.md). It checks the whole ZIP, compiles Solidity 0.8.30 for Shanghai, replays the archived commands on one fresh local VM, compares outputs and calculates the table. The record mode of [run.mjs](run.mjs) was used only for original collection. It refuses to overwrite the log. No personal authorisation is recreated.
