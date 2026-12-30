# BencaoChain · IFTE0007

[Decision evidence and batch comparison](Evidence/Decision/README.md) covers three live supervised reviews in isolated local machines, two statements, the £4 discrepancy, a 45-hour completion and the two tariff sources. Replay checks the recorded judgments without calling an AI service. No new public transactions were made.

**[Start here](START-HERE.md)** · [Full 75-hour run](Evidence/Integrated-75/README.md) · [Tariffs, paired review and three local approvals](Evidence/Plan-B/README.md) · [Original session evidence and batch map](Evidence/Unified-Audit/README.md)

One BCU is the right to request one whole hour of G1 GPU service. A centre keeps its equipment. Base (101) protects a minimum allocation. Only Reward (102) can move through a sale. This prototype uses synthetic records, test assets and a model of sterling settlement.

**Start with the [narrated walkthrough](Walkthrough.mp4)** (4 min 49 s, H.264/AAC) and the [public evidence](Sepolia/13-approved-issuance/05-chain-replay.json). The submitted ZIP is the definitive implementation snapshot. No wallet, signing key, paid provider or AI account is needed to review it.

| Time | Demonstration | Evidence |
|---|---|---|
| 00:00 | Rights and the 75-hour limit | [Contract](BCU-Day1/lifecycle/Lifecycle.sol) and [backing](Sepolia/backing.json) |
| 00:34 | Proposal, refusal and approval evidence | [Unsigned proposal](Sepolia/04-proposal/proposal.json) and [wallet refusal](Sepolia/03-rejection/) |
| 01:08 | Three public issues | [Issue records and images](Sepolia/13-approved-issuance/) |
| 01:25 | Recommendation, referral and stop | [Review decisions](Evidence/Decision/audit.json) |
| 01:42 | Published tariff and bid threshold | [Valuation](Evidence/Decision/welfare.json) |
| 01:59 | Resale proceeds and two statements | [Ledger and review](Evidence/Decision/6dc54a/calls.jsonl) |
| 02:33 | Adverse cases | [Agent matrix](BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/matrix.md) |
| 02:50 | Four cases and referral counts | [Comparison](Evidence/Plan-B/Comparison/results.json) |
| 03:07 | Registration mismatch and separate approval | [Trial records](Sepolia/14-controlled-demo/) and [signed backing](Sepolia/15-signed-backing/replay.json) |
| 03:58 | Session evidence and reference block ages | [Session extracts](Evidence/Unified-Audit/session.json) and [measured times](Reproduction/timing.json) |
| 04:15 | Separate five-hour service test | [Test scope and results](Evidence/Integration/) |
| 04:32 | Offline verification | [Replay script](Reproduction/verify.mjs) |

## Start here for marking

From the root of the extracted ZIP, use the independent [replay environment](Reproduction/README.md). Installation needs the registry or a populated cache. The remaining work runs locally. Do not launch any wallet interface.

```sh
cd Reproduction
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
```

The current replay is checked from the distribution ZIP. See the [Ubuntu runs](https://github.com/ZitongZhao2026/BencaoChain-IFTE0007/actions/workflows/verify-release.yml) for its digest and results. The preceding core suite passed on [macOS](Reproduction/records/macos.txt) and [Ubuntu](Reproduction/records/ubuntu.txt). Ganache is only needed for the optional historical lab. The ZIP is the authoritative snapshot. If checking a Git checkout, preserve original line endings. All paths below are relative to the extracted root.

| Evidence | What it supports |
|---|---|
| [G1-I75](Evidence/Integrated-75/README.md) | Three proposals, local approvals, project sale, eight completed bookings, 75 burned and zero remaining escrow |
| [G1-LAB-02](BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/tools.jsonl) | Original agent choices, dated inputs, simulated approval and reconciliation |
| [LAB-28](Evidence/Prospective/README.md) | One fresh decision made before answer disclosure, with an early stop |
| [G1-03](Sepolia/13-approved-issuance/) | Original 75 issued and a [separate refusal](Sepolia/03-rejection/) |
| [G1-SIGNED-BACKING](Sepolia/15-signed-backing/) | Prior public authorisation and issue 432 seconds later. Review ages were [336 and 420 seconds](Reproduction/timing.json). |
| [Service test](Evidence/Integration/) | Local simulations only, with a test verifier for delivery |

## Evidence guide for the revised submission

Read the [agent evidence index](Evidence/Agent-Audit/README.md) for original calls, the separate rejection, the public decision and the later review. [Integration results](Evidence/Integration/README.md) distinguish the unchanged contracts through rebooking from the test verifier used for delivery. Appendix E gives the corresponding observations. The earlier project notes below remain historical records.

## Separate Sepolia trials

All records below use chain 11155111. Each trial has its own budget, service period and supply. Do not add either trial to G1-03. The unsigned preparation documents in each development directory are dated snapshots. The public receipts below supersede their pre-deployment status.

**G1-CONTROLLED-DEMO.** The [deployment](Sepolia/14-controlled-demo/deploy-summary.json) and [registration](Sepolia/14-controlled-demo/attest-reconciled-12416781.json) succeeded on chain. The verifier wallet wrapped the requested call in a type 4 transaction. The reviewed envelope specified type 2. The workflow stopped at registration with zero issued. Compare the [deployment](Sepolia/14-controlled-demo/deploy-public-reads.json) and [registration](Sepolia/14-controlled-demo/registration-public-reads.json) responses.

**G1-SIGNED-BACKING.** The verifier signed a scoped message off chain. The [approval contract](BCU-Day1/signed-backing/Handoff.sol) verified that signature at deployment. Its [registration adapter](BCU-Day1/signed-backing/Backing.sol) registered the synthetic backing in the [revised service contract](BCU-Day1/LocalControls/lifecycle/Lifecycle.sol). The [review interface](BCU-Day1/signed-backing/desk/) prepares requests. It holds no signing key. A preview is never counted as consent.

| Action | Block | Events | Evidence |
|---|---:|---|---|
| [Deployment and registration](https://sepolia.etherscan.io/tx/0xaf3175af8cea82a54dd5e839caf40f76c7ef9b9a35fd2e981fdcf4d01238adcd) | 12,422,618 | Evidence | [Three-node reads](Sepolia/15-signed-backing/deploy.json) |
| [Prior approval](https://sepolia.etherscan.io/tx/0x717a695825578336a7f0b8aacbf3409b1b0fb5b513ee3dfeb484d1927629ab49) | 12,422,652 | HumanApproval | [Three-node reads](Sepolia/15-signed-backing/approve.json) |
| [Execution](https://sepolia.etherscan.io/tx/0x71070ce6516844cca19be8582fed104700c9909cd5cc23978edfc8051b93c304) | 12,422,684 | TransferSingle, TransferSingle, Issued, Completed | [Three-node reads](Sepolia/15-signed-backing/execute.json) |

Approval contract [0x98aa15652035acBCF099f2ca4771ef71BFaa04Bd](https://sepolia.etherscan.io/address/0x98aa15652035acBCF099f2ca4771ef71BFaa04Bd) and token [0xb2F3738f19BCd9c401b6534921b9723BF47b9579](https://sepolia.etherscan.io/address/0xb2F3738f19BCd9c401b6534921b9723BF47b9579). The approval left balances unchanged. After 432 seconds, execution consumed the same request. Alice received 12 Base and 8 Reward. Issued units rose from 0 to 20, leaving 55 hours of unused backing. The approval contract entered Used and permits zero further issues. Archived fields labelled available or remaining measure the backing limit less cumulative issuance. The two issuer transactions prove the order of authorisations. They cannot establish who controlled the key or guarantee delivery.

The [balance comparison](Sepolia/15-signed-backing/balances.json) decodes the states immediately before and after issue. The [deployment](Sepolia/15-signed-backing/explorer/deploy.jpg), [approval](Sepolia/15-signed-backing/explorer/approve.jpg) and [issue](Sepolia/15-signed-backing/explorer/execute.jpg) images are original Etherscan captures. The corresponding JSON extracts record selected fields, URLs and retrieval times. The issuer reported personally confirming each wallet request. The independent on-chain evidence consists of the signed transactions and their events.

### What the core replay checks

The [offline verifier](BCU-Day1/signed-backing/replay-public.mjs) rebuilds the message from the public deployment input and checks the verifier signature. It reconstructs all three issuer transactions, matches block links, costs and events, then compares the recorded responses to the expected contract state. Each deployed state includes 71 token and 22 approval checks. A successful comparison produces no differences. See [the replay](Sepolia/15-signed-backing/replay.json) and [the isolated rehearsal](BCU-Day1/signed-backing/offline/guarded-rehearsal.json). The rehearsal substitutes a public test vector and is separate from the live data.

The original baseline follows. Its approval limitations and balances refer to G1-03 alone.

## G1-03 deployment and issuance

Ethereum Sepolia, chain 11155111, batch G1-03. [Lifecycle contract](https://sepolia.etherscan.io/address/0x4600FA8b5ED2FfcFE04D976972242af8Db4431da) · [deployment](https://sepolia.etherscan.io/tx/0xa5465443b7d44cf4d2ab9038235fb317270bc08687a24926a6821cd998c7207c) · [registration](https://sepolia.etherscan.io/tx/0x2961e48bfbfafc8331e5c444c00b10dff61849038420aa3d8546bba377b09600). The verifier registration was reported as inadvertent. The approval evidence concerns the later issues.

| Holder in the public results | Original batch alias | Base | Reward | Cumulative | Inclusion block |
|---|---|---:|---:|---:|---:|
| [Alice](https://sepolia.etherscan.io/tx/0xcaeca2a3e3dfaac9aba13c2752c3a9e3bbc8ac309aa33dd97aa0074ba29f6ed4) | alice | 12 | 8 | 20 | 12411523 |
| [Bob](https://sepolia.etherscan.io/tx/0xfb1197f00a45a41a28d101f9af08165523f30b5c69df45ef757b8b8a427e07d2) | david | 12 | 17 | 49 | 12411741 |
| [Carol](https://sepolia.etherscan.io/tx/0x62b3b5ded47e865082a9438886b75cc3de4aa6e229eba8a9a27f5726af4bd2ef) | chen | 12 | 14 | 75 | 12411742 |
| Buyer D | bob | 0 | 0 | 75 | Final balance |

The names are synthetic. Match addresses against [the holder list](Sepolia/13-approved-issuance/04-multi-holder-issuance.json). Local Bob is a separate simulated buyer. The holder screenshot counts token types. Use balance reads for quantities.

1. [Deployment](Sepolia/01-deployment/verified.json) and [registration](Sepolia/02-attestation/verified.json) establish the contract and its limit. The [23 December refusal](Sepolia/03-rejection/) includes wallet accessibility text and a two-provider comparison. No issuance was observed from block 12398863 through 12398882.
2. [Alice's proposal](Sepolia/04-proposal/proposal.json) withheld execution authority. In [the issue folder](Sepolia/13-approved-issuance/), compare 01 through 03 with the proposal, then 04 with 05. The first local snapshot is block 12411521. The adjacent historical block 12411522 also shows zero issued. Each request changes from unused to used. PublicNode, Nodies and Tenderly agree on receipts. PublicNode and Tenderly supply the full historical state. The partial Nodies read remains available.
3. The [operator statement](Sepolia/13-approved-issuance/06-operator-statement.md) records confirmation of prior personal approval of each allocation. Alice's script generated 02 automatically before broadcast. It is not a separately signed human decision. There are no equivalent files for Bob and Carol. The on-chain checks enforce issuer identity, award, limits, proof and uniqueness. The public scripts did not require the separate mock decision used in the lab.
4. Folders 05–12 document earlier checks, a pre-issue zero-holder image, frozen reviews and deployment observations. The original v3.5 reviewer remains read-only. The independent coursework-handoff trial is a different deployment. Its records do not authorise G1-03. Historical references to earlier appendices or paths in archived files use their original numbering. The current evidence map is A for G1-03, B for local tests, C for timing controls and D for the two additional public trials.

## Optional historical Ganache lab in a separate fresh copy

Check the manifest from the extracted root before installing dependencies. On Linux replace shasum -a 256 with sha256sum. Each nested manifest retains its original scope. The root manifest covers every file inside the implementation directory except itself. The distribution ZIP is checked separately.

```sh
shasum -a 256 -c SHA256SUMS
cd BCU-Day1
npm install --ignore-scripts --no-audit --no-fund
node check-deployment-record.mjs
node verify-issuance.mjs > ../issued-replay.json
diff -u ../Sepolia/13-approved-issuance/05-chain-replay.json ../issued-replay.json
node LocalControls/check.mjs > ../timing-replay.json
diff -u LocalControls/results.json ../timing-replay.json
cd agent-lab
node verify.mjs 2026-12-19T21-29-56-333Z 2026-12-19T21-33-52-422Z > ../../agent-replay.json
diff -u ../../verification.json ../../agent-replay.json
```

The three comparisons should print no differences. The deployment verifier reports deployment only. Its historical result cannot establish any later issue. The issuance verifier uses stored public responses by default and checks the signed transactions, contract, data, logs and historical balances. No network flags are needed. The bigint library may use its JavaScript fallback.

Use Node.js 18.13.0 and npm with the supplied lockfile. Installation needs registry access or a populated cache. This release was checked with the installed pinned packages. Dependencies are Solidity 0.8.30, OpenZeppelin Contracts 5.4.0, ethers 6.15.0 and Ganache 7.9.2. Solidity uses Shanghai and 200 optimiser runs. The lab and replay use temporary execution on chain 31337. No state persists.

For a new local run in a disposable copy, run `node replay.mjs` inside BCU-Day1/agent-lab and compare its printed ID with the first ID above using verify.mjs. The [mandate](BCU-Day1/agent-lab/AGENT.md), [tool guide](BCU-Day1/agent-lab/README.md), [dated input](BCU-Day1/inputs/M-17.json) and [ten tool calls](BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/tools.jsonl) document the original supervised choices. The deterministic replay uses a mock decision and produces no signature or receipt. Expect eight matched stages, 12 simulated events and three positive controls plus 63 stops. The separate contract matrix counts steps.

## Deployment configuration and scope

The [compiler and local deployment harness](BCU-Day1/lifecycle/lab.mjs) creates temporary actors and Lifecycle in a simulated call through Simulation.sol. For the public build inspect [plan.mjs](BCU-Day1/sepolia-v3/plan.mjs), the [batch](Sepolia/batch.json) and [backing](Sepolia/backing.json). The original constructor takes the issuer, separate verifier, holders ordered alice, chen, david, bob, schedule digest, the four Unix cutoffs in trade, cancellation, booking and delivery order, and 10,000 pence of buyer cash. Check the archived deployment input and 12,177-byte runtime against the deployment receipt. Do not redeploy or resend. The original authorisation window and account sequence cannot be reused.

The local experiment sells five Reward units for £27.50. After metered use, 20 cumulative less five burned leaves 15 recorded after booking closed. Escrow falls to £280. The [corrected timing checks](BCU-Day1/LocalControls/results.json) concern a separate build. The original G1-03 contract measures duration from the booking timestamp. Do not use it for physical delivery. The archived scripts approve-and-broadcast.mjs and issue-remaining-holders.mjs are historical source only. Do not run them, connect wallets or provide credentials. No private keys are included.

## Report and media

Run `pdflatex -no-shell-escape BencaoChain-IFTE0007-Final.tex` twice from the extracted LaTeX source directory. The report draws the two-centre stress scenario in LaTeX and embeds two original explorer screenshots. The separate LaTeX source bundle supplies repository.tex with the fixed implementation commit. Without that file the cover displays the archive name instead. This avoids embedding a commit hash in its own contents. The ZIP remains usable independently. The old BCU-2 scenario and its artwork remain in the implementation archive for provenance. They are outside the final report and were never issued.

The historical [allocation chart script](media/allocation.py) uses matplotlib. The [walkthrough script](media/walkthrough.py) uses macOS system voice Daniel, ReportLab, Poppler and FFmpeg. Pass a new output directory to the script. It renders a narrated evidence walkthrough without reconnecting to a chain. Library and design sources are attributed in the report and package lock.
