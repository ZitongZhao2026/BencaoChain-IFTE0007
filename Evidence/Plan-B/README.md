# Three separate offline checks · 29 December 2026

Run the [default replay](../../Reproduction/README.md) from the extracted ZIP. It recomputes the calculations, checks the recorded decisions against the committed inputs and answer key, and runs a fresh in-memory approval sequence. It makes no new AI request. None of these exercises changes the [public batch history](../Unified-Audit/README.md).

## 1 · External cost and adoption

The University of Edinburgh's [EIDF tariff](https://eidf.ed.ac.uk/access) was updated on 9 November 2026 and checked on 29 December. See Pricing, public AND non-profit organisations, GPU Service. Full A100, H100 and H200 devices cost £1.20236, £1.96985 and £2.36995 per GPU hour before VAT. These are listed rates for eligible organisations. Shared queues, desktop access, workload speed, taxes and scheduling can change the delivered cost. No G1 equivalence, urgent reservation or executed market price was observed.

[Inputs and calculations](Valuation/model.mjs) · [Unrounded threshold and sensitivity output](Valuation/results.json). With external cost C, booking probability p, conditional delivery probability d and full collection, the bid is p[dC + (1−d)min(C,6)] − 0.20. Only C has a tariff benchmark. Both probabilities of 0.9, £0.20 friction, the £6 cap and £8 urgent case are assumptions. The £5.50 ask clears at C ≥ £6.370370… or £6.38 to whole pennies. The H100 example gives £1.57 and a £3.93 deficit at that ask. The urgent case gives £6.82. Loss of all recovery lowers it to £6.28.

The £100 reservation is sunk only for a comparison within the existing contract. With 75 hours used, its £400 total averages £5.33 per hour. Incremental benefit over a central register is H(C−4)−20, conditional on H additional outside purchases avoided. Below £4, using internal capacity loses money on that comparison. There is no measured adoption advantage. Two simultaneous outages leave 25 claims at risk. Recovering all, half or none of £50 in attributable bonds leaves £50, £75 or £100 uncovered after £100 of unused escrow at £8 per replacement.

## 2 · Identical records, different review policies

[Input and salted answer commitments](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/commit/6af7e6bc15b51acab6bf06a83c767a101ffce195) · [first response digest](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/commit/6edb866f2c765520e16c27d9ba64b6604940d439) · [instructions](Comparison/AGENT.md) · [calls and grounds](Comparison/events.jsonl) · [reference key](Comparison/reveal.json) · [scores](Comparison/results.json).

| Record | Structured rules | Supervised Codex (GPT‑6) | Reference | Decisive evidence |
|---|---|---|---|---|
| f50ef1d4 | Refer | Refer | Refer | Two equally authoritative R19 notices conflict |
| 4bfc79f4 | Refer | Stop | Stop | Cancelling 09:00–11:00 leaves an 11:00–12:00 overlap |
| 06f7fa09 | Stop | Stop | Stop | Revoked proof, despite a future expiry |
| c291255d | Refer | Clear | Clear | R82 maintenance excludes the requested R43 |

The same structured checks apply to both. The fixed comparator can use typed intervals and refers unresolved prose. Codex selected documents from a catalogue. Eleven versus twelve reads exclude the common catalogue. One referral was warranted in each arm. Neither cleared an unsafe case or denied a valid one. Clear means eligible for further checks only. The comparison shows two fewer referrals against this limited parser. It cannot establish lower cost or superiority over a richer parser. The supervised reviewer helped design the examples and knew the case types. The key was disclosed after recording decisions. This was neither independent blinding nor a population sample. The public digests support order, not proof of ignorance.

## 3 · Approval coverage across three awards

[Gate](Allocation/BatchLab.sol) · [runner](Allocation/run.mjs) · [call data, events and state](Allocation/results.json). A new local gate alone holds the issuer role on an isolated instance of the unchanged Lifecycle source used by the signed-backing deployment. The runner checks its SHA-256, uses simulated callers on chain 31337 and compiles for Shanghai. Constructor slots are Alice, Carol, Bob, buyer to preserve the 8, 14, 17 reward order. The execution sequence is Alice, Bob, Carol. These local roles are unrelated to balances in the earlier sale.

The simulated verifier registers four 25-hour centres, four £50 deposits and £300 escrow. The gate checks cover, proof, time, role and cost limits. Each approval binds a zero-value call to the chain, gate, token, method, recipient, both amounts, schedule, proof, version, unique request and expiry. A distinct operator can consume it once in a later block. The log records approval and execution heights 4/6, 7/8 and 9/10. Totals rise 0 → 20 → 49 → 75, comprising 36 Base and 39 Reward. No prior approval, using Alice's approval for Bob and repeating Carol's call each failed with unchanged recorded state.

This proves enforcement in the local design only. No human identity was authenticated. The original G1-03 relied on operator review. Only the separate public G1-SIGNED-BACKING demonstration enforced Alice's prior approval. Its unused 55 units are inaccessible there. Do not add these totals.
