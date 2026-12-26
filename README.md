# BencaoChain · IFTE0007

One BCU is the right to request one whole hour of G1 GPU service. A centre keeps its equipment. Base (101) protects a minimum allocation. Only Reward (102) can move through a sale. This prototype uses synthetic records, test assets and a model of sterling settlement.

**Start with the [narrated walkthrough](Walkthrough.mp4)** (3 min 24 s, H.264/AAC) and the [public evidence](Sepolia/13-approved-issuance/05-chain-replay.json). The submitted ZIP is the definitive implementation snapshot. No wallet, signing key, paid provider or AI account is needed to review it.

| Time | Demonstration | Evidence |
|---|---|---|
| 00:00 | Rights and the 75-hour limit | [Contract](BCU-Day1/lifecycle/Lifecycle.sol) and [backing](Sepolia/backing.json) |
| 00:34 | Proposal, refusal and approval evidence | [Unsigned proposal](Sepolia/04-proposal/proposal.json) and [wallet refusal](Sepolia/03-rejection/) |
| 01:08 | Three issues and explorer records | [Issue records and images](Sepolia/13-approved-issuance/) |
| 01:59 | Local sale, booking, cancellation and use | [Local lifecycle](BCU-Day1/lifecycle/runs/2026-12-19T21-25-15-249Z/matrix.md) |
| 02:33 | Adverse cases | [Agent matrix](BCU-Day1/agent-lab/runs/2026-12-19T21-29-56-333Z/matrix.md) |
| 02:50 | Proposed BCU-2 and reproducibility | [Scenario only](token_allocation_pie.png) and [replay comparison](verification.json) |

## Public deployment and issuance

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
4. Folders 05–12 document earlier checks, a pre-issue zero-holder image, frozen reviews and deployment observations. The original v3.5 reviewer remains read-only. The independent coursework-handoff trial is a different deployment. Its records do not authorise G1-03. Historical references to earlier appendices or paths in archived files use their original numbering. The current evidence map is A for public results, B for local tests and C for timing controls.

## Reproduce from a fresh extraction

Check the manifest from the extracted root before installing dependencies. On Linux replace shasum -a 256 with sha256sum. The four nested manifests retain their original scope. The outer list covers the distributed files other than checksum lists, ZIP files and hidden files.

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

The local experiment sells five Reward units for £27.50. After metered use, 20 cumulative less five burned leaves 15 outstanding. Escrow falls to £280. The [corrected timing checks](BCU-Day1/LocalControls/results.json) concern a separate build. The unchanged public contract measures duration from the booking timestamp. Do not use it for physical delivery. The archived scripts approve-and-broadcast.mjs and issue-remaining-holders.mjs are historical source only. Do not run them, connect wallets or provide credentials. No private keys are included.

## Report and media

Run `pdflatex -no-shell-escape BencaoChain-IFTE0007-Final.tex` twice from this directory. The report embeds the chart and two original explorer screenshots. The cover uses a companion repository.tex file when a fixed public commit is available. The ZIP remains usable independently. The proposed 100,000 BCU-2 distribution is a separate financing scenario. None were issued.

The [chart script](media/allocation.py) uses matplotlib. The [walkthrough script](media/walkthrough.py) uses macOS system voice Daniel, ReportLab, Poppler and FFmpeg. Pass a new output directory to the script. It renders a narrated evidence walkthrough without reconnecting to a chain. Library and design sources are attributed in the report and package lock.
