# Three conditional decisions on Sepolia

**Evidence cut-off 25 December 2026, 17:38:19 UTC.** G1-COURSE-DEMO, chain 11155111.

The operator agreed to one registration of simulated capacity and funding, subject to all checks passing and separate personal confirmation in MetaMask. Each attempt ended before the wallet received a transaction request. The local records document the decisions reported by the operator. They do not independently authenticate a person or establish an on-chain change.

| Decision (UTC) | Check that stopped the request | Primary record |
|---|---|---|
| 16:04:02.198 | Two rounds passed. The three providers agreed on block 12,410,684. The wallet returned a different latest block hash. Its height was not recorded. | [Browser stop](approval/session/03-browser-stopped.json) and [screen observation](approval/stop-observation.json) |
| 17:28:41.403 | Tenderly returned HTTP 429 and error −32005 on the 22nd historical event query. Round one remained incomplete. | [Request and response](aligned-approval/reads/archive.json) and [interval](aligned-approval/limit-observation.json) |
| 17:38:17.870 | PublicNode and Tenderly reported 12,411,103. Nodies reported 12,411,101. The opening check permits only the same block or its direct parent. | [Three responses](paced-approval/reads/archive.json) and [comparison](paced-approval/head-observation.json) |

## Scope of the decisions

The verifier account `0xfF91779312F2bd0A21c6878C0B5EFf33aD2dd768` would call `attest` on `0x6875d48866b31FE6BCF5c41B951d5703494450EC`. The proposed record covers four centres with 25 GPU hours and a £50 bond each, plus £300 held for use. A 25-hour reserve leaves a proposed limit of 75. The transfer value is zero and the fee ceiling is 0.0027 SepoliaETH. No decision permits issuance to Alice.

Each folder contains the exact decision in `session/01-review-request.json` and the public responses in `reads/archive.json`. All three decisions specify the same unsigned transaction digest, `0xc7cd6b36e38f8512f1f9d9d57cbb83aab8867f357e286672137978837bef061e`. The approval and checks from separate attempts cannot be combined. No wallet signature, transaction hash, receipt or successful registration is claimed here.

## Integrity

From the extracted folder run `shasum -a 256 -c EVIDENCE.sha256`. This archive is a supplement to the implementation. The original workstation manifests also reference files in the full project outside this extract. The supplement contains no wallet credentials and does not require a network connection for inspection.
