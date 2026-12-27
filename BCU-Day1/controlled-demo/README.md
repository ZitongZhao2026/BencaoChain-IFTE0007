# Controlled batch | review archive, 26 December 2026

This is an independent synthetic batch. No wallet was connected, no decision was given and no transaction was submitted for it. G1-03 remains the only public issuance described in the report. No additional capacity, delivery or payment has been observed. The separate historical classroom deployment is not part of this schedule.

## Reproduce without an account

Use Node 18.13.0. Install the parent BCU-Day1 dependencies as described in the main README. From this directory, run the following in a disposable copy. Only dependency installation needs a registry or populated cache.

    npm ci --ignore-scripts --no-audit --no-fund
    node verify.mjs > ../observed-review.json
    diff -u evidence/verification.json ../observed-review.json
    node check-handoff.mjs > ../observed-handoff.json
    diff -u evidence/handoff-check.json ../observed-handoff.json

Both comparisons should be empty. The first rebuilds the exact code, checks source and evidence hashes, reconstructs the three previous signed public transactions and compares the candidate simulation with the archived responses. The second checks the two recorded rounds, the client comparison and the unsigned transaction digests. Its synthetic decision exists only in memory. It never calls a wallet or starts a server.

Solidity 0.8.30, Shanghai, 200 optimiser runs, OpenZeppelin 5.4.0 and ethers 6.15.0 match the parent package. EthereumJS VM 8.1.1 runs isolated messages. Its gas measurements use Shanghai rules and do not price a live transaction. The parent LocalControls/lifecycle/Lifecycle.sol is the corrected implementation. Terms.sol is checked against the pinned schedule and backing on each import. All processing uses whole service units and pence.

## Evidence and limits

* The supervised Codex mandate is in ../AGENT.md. The original two operational runs are preserved under ../agent-lab. For this review the agent selected the dated schedule and backing, followed M-17, checked the separate window, reconstructed historical nonces, ran the isolated model, requested public reads and reviewed the results. The exact proposed inner call is built in prepare.mjs. review.json is the initial static dossier. It grants no authority.
* evidence/candidate-model.json records simulated nonces 13 and 1, synthetic block hashes, four contract states, 21 refusal probes and seven accounting states. No test key is used. The side branches are independent. After the simulated sale and fulfilment, 20 issued less five removed leaves 15. £20 is credited and £280 stays in escrow. evidence/local.json uses illustrative nonces 44 and 6.
* The first read-1798245330034 archive lacked an independent nonempty state witness for each hypothetical call. proof-1798274197461 records the subsequent historical-state failure. Neither is the basis for clearance. read-1798274218864 is the complete record. For each provider, compare the fixed, latest and pending constructor returns with the expected runtime. The later calls use temporary code and storage from the isolated simulation. Observe.sol checks both runtime hashes, 91 calls and 99 result words before each step. A separate checkExecution result must be true. These are counterfactual calls with no persistent effect.
* refresh-1798274591338 contains a separate deployment-only trial with two rounds starting 61.053 seconds apart. PublicNode, Nodies and Tenderly agreed on the account, candidate addresses and gas estimate. Fee quotes can differ within the agreed ceilings. No saved result can be used as a current wallet check. All three providers may depend on shared infrastructure.
* prior/ retains historical public records for account continuity. The role identifiers david and chen refer to G1-03 recipients Bob and Carol. The key named bob is the simulated buyer role in this model. Its public address is the fourth holder, not public recipient Bob.

## Authorisation boundary

The candidate is for chain 11155111 only. The funding and service records are synthetic. The batch has a separate service window of 8–10 January 2027 UTC, with issuance closing on 5 January at 12:00 UTC. Approval requires 30 minutes remaining. Never start a later step from a model, an expired approval or an unverified transaction hash.

| Action | Required operator | Gas limit | Maximum test ETH |
|---|---|---:|---:|
| Create approval contract and token | NCT | 45,399,063 | 0.090798126 |
| Register evidence on token | Verifier | 1,800,000 | 0.002700000 |
| Approve recipient and exact allocation | NCT | 1,500,000 | 0.003000000 |
| Execute in a later block | NCT | 1,500,000 | 0.003000000 |

Each transaction sends zero ETH as value. The four maximum fees total 0.099498126 test ETH. Fee limits are ceilings, not estimates of actual cost. The intended issue is Alice 12 Base plus 8 Reward. Other awards cannot be issued through this demonstration contract. The 55 unused units are not transferable to another batch. This wrapper cannot be used to modify G1-03.

The preflight.mjs and trial.mjs commands require --read-only and use only allowlisted public reads. No live rerun is needed for assessment. Only after separate permission may the local operator use handoff.mjs with --identity-only and a step name. That mode cannot release a transaction. The separate --human-review mode serves one operation on loopback. Step names are deploy, attest, approve and execute. A human must choose the correct account and approve the exact displayed transaction. Two new checks precede handoff. The 30-second freshness check applies to software before opening the wallet. Reading the static terms is untimed. Each dynamic approval or execution has a maximum 15-minute review interval and a block bound. The approval lasts 30 minutes from inclusion and can be revoked. If fields change or deadlines pass, stop. The contract checks the authority of the account. It cannot determine who controls that account or authenticate a physical meter.

The one-use lock precedes the wallet request. A late result is reconciled separately. Never resend after ambiguity. After inclusion and a successor block, the operator can use --audit-hash with the step name and the independently pinned hash. audit.mjs checks signatures, transaction contents, receipt, event order, adjacent blocks and state at each provider. The next step revalidates earlier evidence. A provider missing historical data stops the process. The recording in the main archive covers the published baseline only. No private-session directory is distributed.
