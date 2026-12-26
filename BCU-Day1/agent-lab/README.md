# Supervised Agent and Lifecycle integration

[Main matrix](runs/2026-12-19T21-29-56-333Z/matrix.md) · [Tool records](runs/2026-12-19T21-29-56-333Z/tools.jsonl) · [Independent comparison](comparison.json)

## Boundaries

The supervised Codex session performed the first review using the local [task instructions](AGENT.md). Its mandate was to review Alice's issuance only. The agent chose the evidence reader, followed the M-17 reference, compared scheduled maintenance on 24 December with delivery ending on 23 December and inspected the temporary token state. The program also checks the dates and freezes the inputs. No language model determines the cap, approves a transaction or alters token balances. The file names and reference checks are specific to this example. The replay is a deterministic script, with no second AI decision.

All evidence is synthetic. The batch clock starts on 20 December 2026 at 09:00 UTC. The fixture records a simulated NCT decision 30 seconds later, allows the call at 09:01 and expires at 09:15. Actual tool timestamps describe the computer session. The mock digest is pinned to the Phase 1 test vector before review. A separate process reads that fixture, checks it against the exact proposal and binds its record to the run. The fixture is neither a human identity check nor authority for any real transaction. The gate is local software, not a wallet or on-chain multisig. No approval from a historical session is used.

The new code imports the existing Lifecycle ABI, lab actors, main case and accounting checks. Every EVM experiment is a creation-style eth_call on a fresh in-memory Ganache 31337 chain, with zero wallet accounts and only read/simulation methods. An inspection call reconstructs the attested state. Immediately before execution, a fresh inspection must reproduce it. The main call then reconstructs the batch and executes the scripted lifecycle in one temporary context. The verifier, issuer, seller, buyer and delivery verifier use separate role fixtures. NCT's simulated decision covers only the issue call. Separate counterparty actions are test inputs. No external RPC, persisted deployment, signature, transfer of money, GPU service or transaction receipt exists.

## Replay

Keep this directory alongside the Phase 1 lifecycle folder, its first run results.json, the dated M-17 input, and the parent package and lock files. Use the parent dependencies (Node 18.13, solc 0.8.30, OpenZeppelin 5.4.0, ethers 6.15.0 and Ganache 7.9.2). From this directory run the commands below. No wallet or model account is needed.

```sh
node replay.mjs
node verify.mjs 2026-12-19T21-29-56-333Z 2026-12-19T21-33-52-422Z
```

Replay writes a fresh run. Replace the second identifier with the newly printed run ID to compare against the archived review. The independent verifier recompiles locally without opening a provider. The optional bigint binding falls back to JavaScript here. Keep originals.json internal and exclude it from shared submissions. It indexes historical workspace files. The source manifests and SHA-256 checks detect differences against the retained files. They do not authenticate an external approver.

## Evidence and controls

1. evidence.mjs reads the dated batch and bulletin. inspect.mjs checks 15 contract queries after a synthetic attestation. The batch shares its allocation and capacity evidence. The fixed Lifecycle contract accepts a single attestation version.
2. review.mjs accepts the run ID, holder, whole Base and Reward amounts. The first case (Alice 8 12) stops with exit 2 and writes denial.json. Alice 12 8 produces proposal.json. gate.mjs rechecks exact roles, evidence, award, clock, identifiers, capacity and backing. Only the issue selector and the complete canonical calldata on the pinned envelope are permitted.
3. mock.mjs loads the predefined decision. simulate.mjs independently reads it, repeats the state check and validates the call. Each named artefact is created exclusively. A missing file or existing preflight stops the run. The user never needs to transfer a JSON file between environments.
4. evm.mjs observes Ganache VM CALL and LOG instructions directly. The sender, target, value and calldata come from the live VM stack and memory. The chain ID comes from the local provider. audit.mjs decodes the observed call and event bytes, checks issuance and request consumption, matches each ledger snapshot against the first-stage baseline and recomputes financial identities. VM log observations can include attempted operations, so the check also requires successful call returns and matching state. vm-trace.json is a filtered execution trace. It is not a mined receipt.
5. test.mjs checks 3 positive controls, 61 software refusals on modified copies and 2 observed EVM refusals. A changed recipient is blocked by the test actor before forwarding the call. An exact replay inside the same simulated execution reaches Lifecycle and fails with duplicate. The second attempt must leave balances unchanged with only one Issued event. An abnormal trace is an audit failure, not a rollback of an already executed transaction.
6. seal.mjs retains the result matrix and per-run checksums. verify.mjs checks both manifests, re-evaluates the decision and audit, compares the two runs and checks the original workspace when present. Session and timestamp fields deliberately differ.

A live system would still need identified signers, independent approval storage, network-specific code checks, a fresh permitted call, a mined receipt and after-state reads on the actual network. Do not use these lab addresses, fixtures or simulated time for that purpose.
